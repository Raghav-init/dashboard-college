import { z } from "zod";
import { examInputSchema, type ExamInput } from "@/features/exams/schema";
import {
  callUserAiForJson,
  type UploadedBinaryFile,
} from "@/lib/ai/gemini-client";

const extractedExamsSchema = z.object({
  exams: z.array(examInputSchema).max(60),
});

interface ExtractExamsInput {
  userId: string;
  files?: UploadedBinaryFile[];
  textContent?: string;
  instructions?: string;
  courses: Array<{ id: string; course_name: string; course_code: string | null }>;
}

export type ExtractExamsResult =
  | {
      ok: true;
      exams: ExamInput[];
      providerUsed: "gemini" | "groq";
      modelUsed: string;
    }
  | {
      ok: false;
      code: "missing_key" | "rate_limit" | "failed";
      error: string;
    };

export async function extractExamsWithUserAi(
  input: ExtractExamsInput,
): Promise<ExtractExamsResult> {
  const courseList =
    input.courses.length > 0
      ? input.courses
          .map(
            (c) =>
              `- id: "${c.id}", name: "${c.course_name}"${c.course_code ? `, code: "${c.course_code}"` : ""}`,
          )
          .join("\n")
      : "None saved yet.";

  const extraInstructions = input.instructions?.trim()
    ? `\nUser's custom instructions (follow carefully):\n${input.instructions.trim()}\n`
    : "";

  const prompt = `Extract all exams/assessments from ALL provided files, images, and/or text into strict JSON.
User's saved syllabus courses (link syllabus_course_id when an exam matches a course, else null):
${courseList}
${extraInstructions}
Return ONLY a JSON object with this exact shape:
{
  "exams": [
    {
      "title": "Exam name (include subject if helpful)",
      "exam_date": "YYYY-MM-DD",
      "exam_time": "HH:MM or null (24-hour format)",
      "room": "Room/hall or null",
      "syllabus_course_id": "matching UUID from list above, or null"
    }
  ]
}

Rules:
- Skip rows with missing/unreadable dates instead of inventing dates.
- Use 24-hour HH:MM format for exam_time, or null if not shown.
- Avoid duplicates when multiple pages/files are provided.
- Output raw JSON only, with no markdown fences or extra text.`;

  const aiResult = await callUserAiForJson({
    userId: input.userId,
    prompt,
    files: input.files,
    textContent: input.textContent,
  });

  if (!aiResult.ok) {
    return aiResult;
  }

  const parsed = extractedExamsSchema.safeParse(aiResult.parsedJson);
  if (!parsed.success) {
    return {
      ok: false,
      code: "failed",
      error:
        "AI returned an unexpected exam schedule format. Try clearer files or paste the schedule text.",
    };
  }

  return {
    ok: true,
    exams: parsed.data.exams,
    providerUsed: aiResult.providerUsed,
    modelUsed: aiResult.modelUsed,
  };
}
