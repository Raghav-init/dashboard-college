import { z } from "zod";
import {
  timetableEntryInputSchema,
  type TimetableEntryInput,
} from "@/features/timetable/schema";
import {
  callUserAiForJson,
  type UploadedBinaryFile,
} from "@/lib/ai/gemini-client";

export type { UploadedBinaryFile };

const extractedResponseSchema = z.object({
  entries: z.array(timetableEntryInputSchema).max(150),
});

const EXTRACTION_PROMPT = `Extract the complete weekly college timetable from ALL provided files, images, and/or text into strict JSON.
If multiple files/pages are provided, combine them into one list and avoid duplicate entries.
Return ONLY a JSON object with this exact shape:
{
  "entries": [
    {
      "day_of_week": 1,
      "start_time": "09:00",
      "end_time": "10:00",
      "subject": "Subject name",
      "course_code": "CODE101",
      "room": "Room number or null",
      "teacher": "Teacher name or null",
      "is_lab": false
    }
  ]
}
Rules:
- day_of_week is an integer: 0=Sunday, 1=Monday, 2=Tuesday, 3=Wednesday, 4=Thursday, 5=Friday, 6=Saturday.
- Use 24-hour HH:MM format for start_time and end_time. end_time must be after start_time.
- Mark lab/practical sessions with is_lab: true (and keep their full combined duration as one block).
- If a cell has no class or is a break/lunch, skip it.
- Do not invent missing subjects, rooms, or teachers; use null if not shown.
- Output raw JSON only, with no markdown fences or extra text.`;

interface ExtractTimetableInput {
  userId: string;
  files?: UploadedBinaryFile[];
  textContent?: string;
}

export type ExtractTimetableResult =
  | {
      ok: true;
      entries: TimetableEntryInput[];
      providerUsed: "gemini" | "groq";
      modelUsed: string;
    }
  | {
      ok: false;
      code: "missing_key" | "rate_limit" | "failed";
      error: string;
    };

export async function extractTimetableWithUserAi(
  input: ExtractTimetableInput,
): Promise<ExtractTimetableResult> {
  const aiResult = await callUserAiForJson({
    userId: input.userId,
    prompt: EXTRACTION_PROMPT,
    files: input.files,
    textContent: input.textContent,
  });

  if (!aiResult.ok) {
    return aiResult;
  }

  const parsed = extractedResponseSchema.safeParse(aiResult.parsedJson);
  if (!parsed.success) {
    return {
      ok: false,
      code: "failed",
      error:
        "AI returned an unexpected timetable format. Try clearer files or paste the timetable text.",
    };
  }

  return {
    ok: true,
    entries: parsed.data.entries,
    providerUsed: aiResult.providerUsed,
    modelUsed: aiResult.modelUsed,
  };
}
