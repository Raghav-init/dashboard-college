import type { SupabaseClient } from "@supabase/supabase-js";
import {
  MAIL_CATEGORIES,
  MAIL_CATEGORY_GUIDES,
  type MailCategory,
} from "@/features/mails/config";
import {
  aiSortedMailSchema,
  draftedRuleSchema,
  type AiSortedMail,
} from "@/features/mails/schema";
import { callUserAiForJson } from "@/lib/ai/gemini-client";

interface SortEmailInput {
  userId: string;
  subject: string;
  sender: string | null;
  sanitizedBody: string;
  receivedAt: string;
  courseCodes: string[];
  userFilterPrompt?: string | null;
  supabaseOverride?: SupabaseClient;
  /** When true, marks emails sorted solely from subject/sender/summary (no body) as needs_review if ambiguous. */
  isMetadataOnlyResort?: boolean;
}

export type SortEmailResult =
  | { ok: true; result: AiSortedMail; providerUsed: "gemini" | "groq" }
  | { ok: false; code: "missing_key" | "rate_limit" | "failed"; error: string };

export async function sortEmailWithUserAi(
  input: SortEmailInput,
): Promise<SortEmailResult> {
  const courseList =
    input.courseCodes.length > 0
      ? `User's known course codes: ${input.courseCodes.join(", ")}.`
      : "User has no saved course codes yet.";

  const customRules = input.userFilterPrompt?.trim()
    ? `\nUser's personal filtering rules (follow carefully; if an email matches a rule to hide/ignore it, set "ignore": true):\n${input.userFilterPrompt.trim()}\n`
    : "";

  const categoryGuideText = MAIL_CATEGORIES.map(
    (category) => `- "${category}": ${MAIL_CATEGORY_GUIDES[category]}`,
  ).join("\n");

  const resortNote = input.isMetadataOnlyResort
    ? "\nNote: The full body was already cleared. Classify strictly from Subject, Sender, and Summary. Set needs_review: true if you are unsure.\n"
    : "";

  const prompt = `Classify this college email into ONE OR MORE allowed tabs and extract key dates.
Allowed categories (exact spelling):
${categoryGuideText}

Important rules:
- Sort strictly by the EMAIL CONTENT, even if it was forwarded by a group or mailing list.
- Include mails from ALL student clubs (never exclude small or unfamiliar clubs).
- One mail can belong to multiple tabs (for example, a club-run hackathon belongs in BOTH ["Club Events", "Hackathons"]).
- Under "Hackathons", put CTFs, coding contests, and unclear hackathons under hackathon_track "Software". Use "Hardware" only if clearly hardware/IoT/robotics/embedded.
- Any mail offering On Duty (OD) attendance MUST include "OD".
- Exam schedules, results, registration, and holidays belong in "Academic".
- Only set "ignore": true when the email clearly matches one of the user's personal rules to hide/ignore it. Otherwise keep "ignore": false.
- Set needs_review: true if the category is ambiguous or confidence is low.
- Never invent dates; use null when absent.
- Output raw JSON only.

${courseList}
${customRules}${resortNote}
Return ONLY a JSON object with this exact shape:
{
  "ignore": false,
  "categories": ["Club Events", "Hackathons"],
  "hackathon_track": "Software",
  "course_code": "Matching course code if Subjects is included, else null",
  "summary": "Short 1-sentence summary (max 160 chars)",
  "event_date": "YYYY-MM-DD if the email announces an event date, else null",
  "deadline_date": "YYYY-MM-DD if there is a submission/registration/fee deadline, else null",
  "needs_review": false
}`;

  const emailContent = [
    `Received: ${input.receivedAt}`,
    input.sender ? `From: ${input.sender}` : "",
    `Subject: ${input.subject}`,
    "",
    input.sanitizedBody,
  ]
    .filter(Boolean)
    .join("\n");

  const aiResult = await callUserAiForJson({
    userId: input.userId,
    prompt,
    textContent: emailContent,
    supabaseOverride: input.supabaseOverride,
  });

  if (!aiResult.ok) {
    return aiResult;
  }

  const parsed = aiSortedMailSchema.safeParse(aiResult.parsedJson);
  if (!parsed.success) {
    return {
      ok: false,
      code: "failed",
      error: "AI returned an invalid mail classification format.",
    };
  }

  return {
    ok: true,
    result: parsed.data,
    providerUsed: aiResult.providerUsed,
  };
}

interface DraftRuleInput {
  userId: string;
  intent: "move" | "hide";
  targetCategory?: MailCategory;
  targetHackathonTrack?: "Software" | "Hardware" | null;
  samples: Array<{ subject: string; sender: string | null; summary: string | null }>;
}

export async function draftMailRuleWithUserAi(
  input: DraftRuleInput,
): Promise<{ ok: true; rule: string } | { ok: false; error: string }> {
  const goal =
    input.intent === "hide"
      ? "HIDE (ignore and put in Hidden)"
      : `ALWAYS PUT IN "${input.targetCategory ?? "Other"}"${
          input.targetCategory === "Hackathons" && input.targetHackathonTrack
            ? ` (${input.targetHackathonTrack} track)`
            : ""
        }`;

  const sampleText = input.samples
    .slice(0, 10)
    .map(
      (mail, idx) =>
        `${idx + 1}. Subject: ${mail.subject}${mail.sender ? ` | From: ${mail.sender}` : ""}${mail.summary ? ` | Summary: ${mail.summary}` : ""}`,
    )
    .join("\n");

  const prompt = `Look at these selected college emails and draft ONE short, clear, reusable plain-English filtering rule (1 sentence, max 180 chars) so the AI knows to ${goal} similar emails in the future.
Focus on what these emails have in common (topic, sender pattern, keywords, type).
Do NOT include personal phone numbers, roll numbers, or overly narrow one-off dates.
Return ONLY raw JSON in this exact shape:
{ "rule": "Your single plain-English rule sentence here." }`;

  const aiResult = await callUserAiForJson({
    userId: input.userId,
    prompt,
    textContent: sampleText,
  });

  if (!aiResult.ok) {
    return { ok: false, error: aiResult.error };
  }

  const parsed = draftedRuleSchema.safeParse(aiResult.parsedJson);
  if (!parsed.success) {
    return {
      ok: false,
      error: "AI did not return a valid rule sentence. You can type your rule manually.",
    };
  }

  return { ok: true, rule: parsed.data.rule };
}
