"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { examInputSchema, type ExamInput } from "@/features/exams/schema";
import { extractExamsWithUserAi } from "@/lib/ai/extract-exams";
import type { UploadedBinaryFile } from "@/lib/ai/gemini-client";
import { createServerSupabaseClient } from "@/lib/supabase/server";

const ALLOWED_MIME_TYPES = new Set([
  "application/pdf",
  "image/png",
  "image/jpeg",
  "image/webp",
  "text/plain",
]);

const MAX_FILES = 6;
const MAX_UPLOAD_BYTES = 5 * 1024 * 1024;
const MAX_TOTAL_BYTES = 20 * 1024 * 1024;

const uuidSchema = z.string().uuid("Invalid exam ID.");

export interface ExamActionResult {
  ok: boolean;
  message?: string;
  error?: string;
}

export interface ExtractExamsPreviewResult extends ExamActionResult {
  exams?: ExamInput[];
}

export async function extractExamsUploadAction(
  formData: FormData,
): Promise<ExtractExamsPreviewResult> {
  const supabase = await createServerSupabaseClient();
  if (!supabase) {
    return { ok: false, error: "Supabase is not configured." };
  }

  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();
  if (authError || !user) {
    return { ok: false, error: "Sign in again to upload an exam schedule." };
  }

  const pastedText = String(formData.get("examText") ?? "").trim();
  const instructions = String(formData.get("examInstructions") ?? "").trim();
  const rawFiles = formData
    .getAll("examFiles")
    .filter((item): item is File => item instanceof File && item.size > 0);

  if (rawFiles.length > MAX_FILES) {
    return {
      ok: false,
      error: `Too many files selected. Upload up to ${MAX_FILES} files at once.`,
    };
  }

  const binaryFiles: UploadedBinaryFile[] = [];
  const textParts: string[] = [];
  let totalBytes = 0;

  for (const file of rawFiles) {
    if (file.size > MAX_UPLOAD_BYTES) {
      return {
        ok: false,
        error: `"${file.name}" is too large. Each file must be smaller than 5 MB.`,
      };
    }
    totalBytes += file.size;
    if (totalBytes > MAX_TOTAL_BYTES) {
      return {
        ok: false,
        error: "Combined upload size is too large (max 20 MB total).",
      };
    }
    if (!ALLOWED_MIME_TYPES.has(file.type)) {
      return {
        ok: false,
        error: `"${file.name}" is not a supported type. Use PDF, PNG, JPG, WebP, or TXT.`,
      };
    }
    if (file.type === "text/plain") {
      const content = (await file.text()).trim();
      if (content) textParts.push(content);
      continue;
    }
    const bytes = await file.arrayBuffer();
    binaryFiles.push({
      name: file.name,
      mimeType: file.type,
      base64: Buffer.from(bytes).toString("base64"),
    });
  }

  if (pastedText.length > 0) {
    if (pastedText.length > 40000) {
      return { ok: false, error: "Pasted text is too long." };
    }
    textParts.push(pastedText);
  }

  if (binaryFiles.length === 0 && textParts.length === 0) {
    return {
      ok: false,
      error:
        "Choose one or more exam schedule files (PDF, image, or TXT) or paste the schedule text.",
    };
  }

  const { data: courses } = await supabase
    .from("syllabus_courses")
    .select("id, course_name, course_code")
    .eq("user_id", user.id);

  const result = await extractExamsWithUserAi({
    userId: user.id,
    files: binaryFiles,
    textContent: textParts.join("\n\n") || undefined,
    instructions: instructions.slice(0, 1500) || undefined,
    courses: (courses ?? []) as Array<{
      id: string;
      course_name: string;
      course_code: string | null;
    }>,
  });

  if (!result.ok) {
    return { ok: false, error: result.error };
  }

  return {
    ok: true,
    exams: result.exams,
    message: `Found ${result.exams.length} exam(s) using ${result.modelUsed}. Review and edit before saving.`,
  };
}

export async function saveExtractedExamsAction(
  examsInput: unknown,
): Promise<ExamActionResult> {
  const parsedList = z.array(examInputSchema).min(1).max(60).safeParse(examsInput);
  if (!parsedList.success) {
    return {
      ok: false,
      error:
        parsedList.error.issues[0]?.message ??
        "Fix invalid exam rows before saving.",
    };
  }

  const supabase = await createServerSupabaseClient();
  if (!supabase) {
    return { ok: false, error: "Supabase is not configured." };
  }

  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();
  if (authError || !user) {
    return { ok: false, error: "Sign in again to save exams." };
  }

  // Deduplicate against already saved exams with same lowercase title + date
  const { data: existing } = await supabase
    .from("exams")
    .select("title, exam_date")
    .eq("user_id", user.id);

  const existingKeys = new Set(
    (existing ?? []).map(
      (row) => `${String(row.title).trim().toLowerCase()}|${row.exam_date}`,
    ),
  );

  const nowIso = new Date().toISOString();
  const rowsToInsert = parsedList.data
    .filter((exam) => {
      const key = `${exam.title.trim().toLowerCase()}|${exam.exam_date}`;
      if (existingKeys.has(key)) return false;
      existingKeys.add(key);
      return true;
    })
    .map((exam) => ({
      user_id: user.id,
      title: exam.title,
      exam_date: exam.exam_date,
      exam_time: exam.exam_time,
      room: exam.room,
      syllabus_course_id: exam.syllabus_course_id,
      updated_at: nowIso,
    }));

  if (rowsToInsert.length === 0) {
    return {
      ok: true,
      message: "All exams from the preview already exist.",
    };
  }

  const { error } = await supabase.from("exams").insert(rowsToInsert);
  if (error) {
    return {
      ok: false,
      error:
        "Could not save extracted exams. Confirm migration 0010_stage5_todo_exams.sql has been run.",
    };
  }

  revalidatePath("/exams");
  revalidatePath("/");
  return {
    ok: true,
    message: `Saved ${rowsToInsert.length} exam(s).`,
  };
}

export async function addExamAction(
  _prevState: ExamActionResult,
  formData: FormData,
): Promise<ExamActionResult> {
  void _prevState;
  const rawTitle = String(formData.get("title") ?? "").trim();
  const syllabusCourseId =
    String(formData.get("syllabus_course_id") ?? "").trim() || null;
  const coveredRaw = formData
    .getAll("covered_chapter_ids")
    .map((value) => String(value).trim())
    .filter(Boolean);

  const supabase = await createServerSupabaseClient();
  if (!supabase) {
    return { ok: false, error: "Supabase is not configured." };
  }

  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();
  if (authError || !user) {
    return { ok: false, error: "Sign in again to add exams." };
  }

  // If the simplified form omits exam name, derive it cleanly from the selected syllabus course
  let resolvedTitle = rawTitle;
  if (!resolvedTitle && syllabusCourseId) {
    const { data: courseRow } = await supabase
      .from("syllabus_courses")
      .select("course_name, course_code")
      .eq("id", syllabusCourseId)
      .eq("user_id", user.id)
      .maybeSingle();

    if (courseRow?.course_name) {
      resolvedTitle = courseRow.course_code
        ? `${courseRow.course_name} (${courseRow.course_code})`
        : String(courseRow.course_name);
    }
  }

  const parsed = examInputSchema.safeParse({
    title: resolvedTitle,
    exam_date: String(formData.get("exam_date") ?? ""),
    exam_time: String(formData.get("exam_time") ?? "") || null,
    room: String(formData.get("room") ?? "") || null,
    syllabus_course_id: syllabusCourseId,
    covered_chapter_ids: coveredRaw,
  });

  if (!parsed.success) {
    return {
      ok: false,
      error:
        !syllabusCourseId && !rawTitle
          ? "Pick a theory course for the exam."
          : (parsed.error.issues[0]?.message ?? "Check the exam fields."),
    };
  }

  const { error } = await supabase.from("exams").insert({
    user_id: user.id,
    ...parsed.data,
    updated_at: new Date().toISOString(),
  });

  if (error) {
    // Graceful fallback if 0012_exam_scope.sql has not been applied yet
    if (error.code === "42703" || error.code === "PGRST204") {
      const legacyInsert = await supabase.from("exams").insert({
        user_id: user.id,
        title: parsed.data.title,
        exam_date: parsed.data.exam_date,
        exam_time: parsed.data.exam_time,
        room: parsed.data.room,
        syllabus_course_id: parsed.data.syllabus_course_id,
        updated_at: new Date().toISOString(),
      });
      if (!legacyInsert.error) {
        revalidatePath("/exams");
        revalidatePath("/deadlines");
        revalidatePath("/");
        return {
          ok: true,
          message:
            "Exam added. Run 0012_exam_scope.sql in Supabase to save chapter-level scope.",
        };
      }
    }
    return {
      ok: false,
      error:
        "Could not add exam. Confirm migration 0010_stage5_todo_exams.sql has been run.",
    };
  }

  revalidatePath("/exams");
  revalidatePath("/deadlines");
  revalidatePath("/");
  return { ok: true, message: "Exam added." };
}

export async function deleteExamAction(
  examId: string,
): Promise<ExamActionResult> {
  const idCheck = uuidSchema.safeParse(examId);
  if (!idCheck.success) {
    return { ok: false, error: "Invalid exam ID." };
  }

  const supabase = await createServerSupabaseClient();
  if (!supabase) {
    return { ok: false, error: "Supabase is not configured." };
  }

  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();
  if (authError || !user) {
    return { ok: false, error: "Sign in again to delete exams." };
  }

  const { error } = await supabase
    .from("exams")
    .delete()
    .eq("id", idCheck.data)
    .eq("user_id", user.id);

  if (error) {
    return { ok: false, error: "Could not delete exam." };
  }

  revalidatePath("/exams");
  revalidatePath("/");
  return { ok: true, message: "Exam deleted." };
}
