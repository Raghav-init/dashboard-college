import type { SupabaseClient } from "@supabase/supabase-js";
import { aiSortedMailSchema, type AiSortedMail } from "@/features/mails/schema";
import { MAIL_CATEGORIES } from "@/features/mails/types";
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
    ? `\nUser's personal filtering rules (follow these carefully — if the email matches a rule saying to ignore/hide/skip it, set "ignore": true):\n${input.userFilterPrompt.trim()}\n`
    : "";

  const prompt = `Classify this college email into ONE category and extract key dates.
Allowed categories (exact spelling):
${MAIL_CATEGORIES.map((c) => `- "${c}"`).join("\n")}

Category guide:
- "Academics": subjects, lectures, assignments, exams, professors, class notices
- "Placements & Opportunities": internships, placements, jobs, hackathons, scholarships, competitions
- "Campus & Clubs": student clubs, campus events, fests, workshops, hostels, campus life
- "Admin & Fees": fee receipts, registration, administrative circulars, ID cards
- "Other": anything else worth showing that does not fit above

${courseList}
${customRules}
Return ONLY a JSON object with this exact shape:
{
  "ignore": false,
  "category": "One allowed category",
  "course_code": "Matching course code if category is Academics, else null",
  "summary": "Short 1-sentence summary (max 160 chars)",
  "event_date": "YYYY-MM-DD if the email announces an event date, else null",
  "deadline_date": "YYYY-MM-DD if there is a submission/registration/fee deadline, else null",
  "needs_review": false
}

Rules:
- Only set "ignore": true when the email clearly matches one of the user's personal rules to hide/ignore it (e.g., ads, spam, unwanted newsletters). Otherwise keep "ignore": false.
- Set needs_review: true if the category is ambiguous or confidence is low.
- Never invent dates; use null when absent.
- Output raw JSON only.`;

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
