import {
  syllabusDocumentSchema,
  type SyllabusDocumentInput,
} from "@/features/syllabus/schema";
import {
  callUserAiForJson,
  type UploadedBinaryFile,
} from "@/lib/ai/gemini-client";

const SYLLABUS_PROMPT = `Extract the course syllabus from ALL provided files, images, and/or text into strict JSON.
If multiple files/pages are provided, merge them cleanly into one course syllabus without duplicates.
Return ONLY a JSON object with this exact shape:
{
  "course_name": "Course title",
  "course_code": "CODE101 or null",
  "chapters": [
    {
      "title": "Chapter or Unit title",
      "subtopics": [
        "Subtopic 1",
        "Subtopic 2"
      ]
    }
  ]
}
Rules:
- Keep chapter titles clear and in syllabus order.
- Split comma/semicolon-separated topic lists into clear individual subtopics.
- Do not invent missing topics or course codes; use null if course_code is not shown.
- Output raw JSON only, with no markdown fences or extra text.`;

export interface ExtractSyllabusInput {
  userId: string;
  files?: UploadedBinaryFile[];
  textContent?: string;
}

export type ExtractSyllabusResult =
  | {
      ok: true;
      syllabus: SyllabusDocumentInput;
      providerUsed: "gemini" | "groq";
      modelUsed: string;
    }
  | {
      ok: false;
      code: "missing_key" | "rate_limit" | "failed";
      error: string;
    };

export async function extractSyllabusWithUserAi(
  input: ExtractSyllabusInput,
): Promise<ExtractSyllabusResult> {
  const aiResult = await callUserAiForJson({
    userId: input.userId,
    prompt: SYLLABUS_PROMPT,
    files: input.files,
    textContent: input.textContent,
  });

  if (!aiResult.ok) {
    return aiResult;
  }

  const parsed = syllabusDocumentSchema.safeParse(aiResult.parsedJson);
  if (!parsed.success) {
    return {
      ok: false,
      code: "failed",
      error:
        "AI returned an unexpected syllabus format. Try clearer files or paste the syllabus text.",
    };
  }

  return {
    ok: true,
    syllabus: parsed.data,
    providerUsed: aiResult.providerUsed,
    modelUsed: aiResult.modelUsed,
  };
}
