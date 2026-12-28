import type { SupabaseClient } from "@supabase/supabase-js";
import { getUserDecryptedAiKeys } from "@/lib/ai/user-keys";

export const GEMINI_MODELS = [
  "gemini-3.5-flash-lite",
  "gemini-flash-lite-latest",
  "gemini-flash-latest",
  "gemini-2.5-flash",
] as const;

export const GROQ_DEFAULT_MODEL = "llama-3.3-70b-versatile";
export const GROQ_MODELS = [
  GROQ_DEFAULT_MODEL,
  "llama-3.1-8b-instant",
] as const;

export interface UploadedBinaryFile {
  name: string;
  mimeType: string;
  base64: string;
}

export interface UserAiJsonRequest {
  userId: string;
  prompt: string;
  files?: UploadedBinaryFile[];
  textContent?: string;
  supabaseOverride?: SupabaseClient;
}

export type UserAiJsonResult =
  | {
      ok: true;
      parsedJson: unknown;
      providerUsed: "gemini" | "groq";
      modelUsed: string;
    }
  | {
      ok: false;
      code: "missing_key" | "rate_limit" | "failed";
      error: string;
    };

function parseJsonFromModelText(raw: string): unknown {
  const cleaned = raw
    .trim()
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/\s*```$/, "")
    .trim();
  return JSON.parse(cleaned);
}

function sanitizeProviderMessage(raw: unknown): string {
  if (typeof raw !== "string") return "";
  return raw
    .replace(/AIza[0-9A-Za-z_-]+/g, "[key]")
    .replace(/gsk_[0-9A-Za-z_-]+/g, "[key]")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 180);
}

async function callGeminiModel(
  apiKey: string,
  model: string,
  request: Pick<UserAiJsonRequest, "prompt" | "files" | "textContent">,
): Promise<
  { ok: true; text: string } | { ok: false; status: number; message: string }
> {
  const parts: Array<Record<string, unknown>> = [{ text: request.prompt }];

  for (const file of request.files ?? []) {
    parts.push({
      inline_data: {
        mime_type: file.mimeType,
        data: file.base64,
      },
    });
  }

  if (request.textContent?.trim()) {
    parts.push({ text: request.textContent.trim() });
  }

  const response = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-goog-api-key": apiKey,
      },
      body: JSON.stringify({
        contents: [{ parts }],
        generationConfig: {
          responseMimeType: "application/json",
          temperature: 0.1,
        },
      }),
    },
  );

  let json: {
    candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
    error?: { message?: string };
  };
  try {
    json = (await response.json()) as typeof json;
  } catch {
    return {
      ok: false,
      status: response.status,
      message: `HTTP ${response.status}`,
    };
  }

  if (!response.ok) {
    return {
      ok: false,
      status: response.status,
      message:
        sanitizeProviderMessage(json.error?.message) || `HTTP ${response.status}`,
    };
  }

  const text = json.candidates?.[0]?.content?.parts?.[0]?.text ?? "";
  if (!text) {
    return {
      ok: false,
      status: 500,
      message: "Gemini returned an empty response.",
    };
  }

  return { ok: true, text };
}

async function callGroq(
  apiKey: string,
  model: string,
  prompt: string,
  textContent: string,
): Promise<
  { ok: true; text: string } | { ok: false; status: number; message: string }
> {
  const response = await fetch("https://api.groq.com/openai/v1/chat/completions", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model,
      temperature: 0.1,
      response_format: { type: "json_object" },
      messages: [
        { role: "system", content: prompt },
        { role: "user", content: textContent },
      ],
    }),
  });

  let json: {
    choices?: Array<{ message?: { content?: string } }>;
    error?: { message?: string };
  };
  try {
    json = (await response.json()) as typeof json;
  } catch {
    return {
      ok: false,
      status: response.status,
      message: `HTTP ${response.status}`,
    };
  }

  if (!response.ok) {
    return {
      ok: false,
      status: response.status,
      message:
        sanitizeProviderMessage(json.error?.message) || `HTTP ${response.status}`,
    };
  }

  const text = json.choices?.[0]?.message?.content ?? "";
  if (!text) {
    return {
      ok: false,
      status: 500,
      message: "Groq returned an empty response.",
    };
  }

  return { ok: true, text };
}

/**
 * Calls the signed-in user's own Gemini key (with model fallback on 404/503)
 * and falls back to the user's own Groq key for text-only extraction.
 * Never falls back to any site owner API key.
 */
export async function callUserAiForJson(
  request: UserAiJsonRequest,
): Promise<UserAiJsonResult> {
  const keysResult = await getUserDecryptedAiKeys(
    request.userId,
    request.supabaseOverride,
  );
  if (!keysResult.ok) {
    return { ok: false, code: "failed", error: keysResult.error };
  }

  const { gemini, groq } = keysResult.keys;
  if (!gemini && !groq) {
    return {
      ok: false,
      code: "missing_key",
      error:
        "No AI API key saved. Add your own Gemini key (and optional Groq backup) in Settings.",
    };
  }

  const hasBinaryFiles = (request.files?.length ?? 0) > 0;
  if (hasBinaryFiles && !gemini) {
    return {
      ok: false,
      code: "missing_key",
      error:
        "Reading PDF or image files requires your own Gemini API key in Settings. (Groq works for text/TXT input.)",
    };
  }

  let geminiHitRateLimit = false;
  let lastError = "";

  if (gemini) {
    for (const model of GEMINI_MODELS) {
      const geminiResult = await callGeminiModel(gemini, model, request);
      if (geminiResult.ok) {
        try {
          return {
            ok: true,
            parsedJson: parseJsonFromModelText(geminiResult.text),
            providerUsed: "gemini",
            modelUsed: model,
          };
        } catch {
          return {
            ok: false,
            code: "failed",
            error:
              "Could not parse JSON returned by Gemini. Try clearer files or fewer pages at once.",
          };
        }
      }

      lastError = geminiResult.message;
      if (geminiResult.status === 401 || geminiResult.status === 403) {
        return {
          ok: false,
          code: "failed",
          error:
            "Your Gemini API key was rejected. Check or replace it in Settings.",
        };
      }
      if (geminiResult.status === 429) {
        geminiHitRateLimit = true;
        // Stop retrying other Gemini models immediately so we don't multiply quota burn (4x).
        // Jump straight to Groq backup when available.
        break;
      }
      if (geminiResult.status === 404 || geminiResult.status === 503) {
        continue;
      }
      break;
    }
  }

  let groqHitRateLimit = false;
  if (groq && !hasBinaryFiles && request.textContent?.trim()) {
    for (const model of GROQ_MODELS) {
      const groqResult = await callGroq(
        groq,
        model,
        request.prompt,
        request.textContent.trim(),
      );
      if (groqResult.ok) {
        try {
          return {
            ok: true,
            parsedJson: parseJsonFromModelText(groqResult.text),
            providerUsed: "groq",
            modelUsed: model,
          };
        } catch {
          return {
            ok: false,
            code: "failed",
            error: "Could not parse JSON returned by Groq.",
          };
        }
      }

      if (groqResult.status === 429) {
        groqHitRateLimit = true;
        continue;
      }
      if (groqResult.status === 404 || groqResult.status === 503) {
        lastError = groqResult.message;
        continue;
      }
      if (groqResult.status === 401 || groqResult.status === 403) {
        return {
          ok: false,
          code: "failed",
          error:
            "Your Groq API key was rejected. Check or replace it in Settings.",
        };
      }
      lastError = groqResult.message;
      break;
    }
  }

  if (groqHitRateLimit && geminiHitRateLimit) {
    return {
      ok: false,
      code: "rate_limit",
      error:
        "Both your Gemini and Groq keys hit their rate limits. Unprocessed items will retry later.",
    };
  }
  if (groqHitRateLimit && !gemini) {
    return {
      ok: false,
      code: "rate_limit",
      error: "Your Groq key hit its rate limit. Try again in a minute.",
    };
  }
  if (geminiHitRateLimit) {
    return {
      ok: false,
      code: "rate_limit",
      error: hasBinaryFiles
        ? "Your Gemini key hit its rate limit. Try again in a minute."
        : groq
          ? "Your Gemini key hit its rate limit and Groq backup could not complete right now."
          : "Your Gemini key hit its rate limit and no Groq backup key is saved.",
    };
  }

  return {
    ok: false,
    code: "failed",
    error: lastError
      ? `AI extraction failed: ${lastError}`
      : "AI extraction failed. Check your API key in Settings and try again.",
  };
}
