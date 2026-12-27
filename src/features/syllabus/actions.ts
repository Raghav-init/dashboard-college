"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import {
  normalizeTextKey,
  parseMarkdownChecklist,
} from "@/features/syllabus/logic";
import {
  syllabusDocumentSchema,
  type SyllabusDocumentInput,
} from "@/features/syllabus/schema";
import { extractSyllabusWithUserAi } from "@/lib/ai/extract-syllabus";
import type { UploadedBinaryFile } from "@/lib/ai/gemini-client";
import { createServerSupabaseClient } from "@/lib/supabase/server";

const ALLOWED_MIME_TYPES = new Set([
  "application/pdf",
  "image/png",
  "image/jpeg",
  "image/webp",
  "text/plain",
  "text/markdown",
]);

const MAX_FILES = 6;
const MAX_UPLOAD_BYTES = 5 * 1024 * 1024;
const MAX_TOTAL_BYTES = 20 * 1024 * 1024;

const uuidSchema = z.string().uuid("Invalid ID.");

export interface SyllabusActionResult {
  ok: boolean;
  message?: string;
  error?: string;
}

export interface ExtractSyllabusPreviewResult extends SyllabusActionResult {
  syllabus?: SyllabusDocumentInput;
  providerUsed?: "gemini" | "groq" | "markdown";
}

export async function extractSyllabusUploadAction(
  formData: FormData,
): Promise<ExtractSyllabusPreviewResult> {
  const supabase = await createServerSupabaseClient();
  if (!supabase) {
    return { ok: false, error: "Supabase is not configured." };
  }

  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();
  if (authError || !user) {
    return { ok: false, error: "Sign in again to upload a syllabus." };
  }

  const lockedCourseName = String(formData.get("lockedCourseName") ?? "").trim();
  const lockedCourseCode =
    String(formData.get("lockedCourseCode") ?? "").trim() || null;
  const pastedText = String(formData.get("syllabusText") ?? "").trim();
  const rawFiles = formData
    .getAll("syllabusFiles")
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

    const isMarkdownFile = file.name.toLowerCase().endsWith(".md");
    if (!ALLOWED_MIME_TYPES.has(file.type) && !isMarkdownFile) {
      return {
        ok: false,
        error: `"${file.name}" is not a supported type. Use PDF, PNG, JPG, WebP, TXT, or MD.`,
      };
    }

    if (
      file.type === "text/plain" ||
      file.type === "text/markdown" ||
      isMarkdownFile
    ) {
      const content = (await file.text()).trim();
      if (content) {
        textParts.push(content);
      }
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
        "Choose one or more syllabus files (PDF, image, TXT, or MD) or paste a syllabus / Markdown checklist.",
    };
  }

  // Fast path: if only text/Markdown checklist was given, parse locally with no AI call!
  if (binaryFiles.length === 0 && lockedCourseName) {
    const combinedText = textParts.join("\n\n");
    const localMarkdown = parseMarkdownChecklist(
      combinedText,
      lockedCourseName,
      lockedCourseCode,
    );
    if (localMarkdown) {
      return {
        ok: true,
        syllabus: localMarkdown,
        providerUsed: "markdown",
        message: `Parsed Markdown checklist (${localMarkdown.chapters.length} chapters) without using any AI key. Review before saving.`,
      };
    }
  }

  const contextHint = lockedCourseName
    ? `Target course: ${lockedCourseName}${lockedCourseCode ? ` (${lockedCourseCode})` : ""}. Extract only the syllabus for this course.`
    : "";
  const fullText = [contextHint, ...textParts].filter(Boolean).join("\n\n");

  const result = await extractSyllabusWithUserAi({
    userId: user.id,
    files: binaryFiles,
    textContent: fullText || undefined,
  });

  if (!result.ok) {
    return { ok: false, error: result.error };
  }

  // Always lock course name/code to the theory course card the user uploaded under
  const finalSyllabus: SyllabusDocumentInput = lockedCourseName
    ? {
        ...result.syllabus,
        course_name: lockedCourseName,
        course_code: lockedCourseCode,
      }
    : result.syllabus;

  const sourceCount = rawFiles.length > 0 ? rawFiles.length : 1;
  return {
    ok: true,
    syllabus: finalSyllabus,
    providerUsed: result.providerUsed,
    message: `Extracted ${finalSyllabus.chapters.length} chapter(s) from ${sourceCount} ${sourceCount === 1 ? "source" : "files"} using ${result.modelUsed}. Review before saving.`,
  };
}

export async function saveSyllabusDocumentAction(
  documentInput: unknown,
  matchedCourseId?: string | null,
): Promise<SyllabusActionResult> {
  const parsed = syllabusDocumentSchema.safeParse(documentInput);
  if (!parsed.success) {
    return {
      ok: false,
      error:
        parsed.error.issues[0]?.message ??
        "Fix invalid syllabus fields before saving.",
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
    return { ok: false, error: "Sign in again to save a syllabus." };
  }

  const nowIso = new Date().toISOString();
  let courseId: string | null = null;
  const completedMap = new Map<string, string | null>();

  const { data: existingCourses, error: coursesError } = await supabase
    .from("syllabus_courses")
    .select("id, course_name, course_code")
    .eq("user_id", user.id);

  if (coursesError) {
    return {
      ok: false,
      error:
        "Could not save syllabus. Confirm migration 0006_stage3_syllabus.sql has been run.",
    };
  }

  const incomingCode = parsed.data.course_code
    ? normalizeTextKey(parsed.data.course_code)
    : "";
  const incomingName = normalizeTextKey(parsed.data.course_name);

  const existingMatch =
    (matchedCourseId
      ? (existingCourses ?? []).find((row) => row.id === matchedCourseId)
      : undefined) ??
    (incomingCode
      ? (existingCourses ?? []).find(
          (row) =>
            row.course_code &&
            normalizeTextKey(row.course_code) === incomingCode,
        )
      : undefined) ??
    (existingCourses ?? []).find(
      (row) => normalizeTextKey(row.course_name) === incomingName,
    );

  if (existingMatch) {
    courseId = existingMatch.id;

    const { data: existingChapters } = await supabase
      .from("syllabus_chapters")
      .select("id")
      .eq("course_id", courseId)
      .eq("user_id", user.id);

    const chapterIds = (existingChapters ?? []).map((row) => row.id);
    if (chapterIds.length > 0) {
      const { data: existingSubs } = await supabase
        .from("syllabus_subtopics")
        .select("title, is_completed, completed_at")
        .in("chapter_id", chapterIds)
        .eq("user_id", user.id);

      for (const sub of existingSubs ?? []) {
        if (sub.is_completed) {
          completedMap.set(normalizeTextKey(sub.title), sub.completed_at);
        }
      }
    }

    const { error: updateCourseError } = await supabase
      .from("syllabus_courses")
      .update({
        course_name: parsed.data.course_name,
        course_code: parsed.data.course_code,
        updated_at: nowIso,
      })
      .eq("id", courseId)
      .eq("user_id", user.id);

    if (updateCourseError) {
      return { ok: false, error: "Could not update course details." };
    }

    const { error: clearChaptersError } = await supabase
      .from("syllabus_chapters")
      .delete()
      .eq("course_id", courseId)
      .eq("user_id", user.id);

    if (clearChaptersError) {
      return { ok: false, error: "Could not replace existing chapters." };
    }
  } else {
    const { data: insertedCourse, error: insertCourseError } = await supabase
      .from("syllabus_courses")
      .insert({
        user_id: user.id,
        course_name: parsed.data.course_name,
        course_code: parsed.data.course_code,
        updated_at: nowIso,
      })
      .select("id")
      .single();

    if (insertCourseError || !insertedCourse) {
      return { ok: false, error: "Could not create course record." };
    }
    courseId = insertedCourse.id;
  }

  const chapterRows = parsed.data.chapters.map((chapter, index) => ({
    user_id: user.id,
    course_id: courseId,
    title: chapter.title,
    sort_order: index,
  }));

  const { data: insertedChapters, error: insertChaptersError } = await supabase
    .from("syllabus_chapters")
    .insert(chapterRows)
    .select("id, sort_order")
    .order("sort_order", { ascending: true });

  if (insertChaptersError || !insertedChapters) {
    return { ok: false, error: "Could not save syllabus chapters." };
  }

  const chapterIdByOrder = new Map(
    insertedChapters.map((row) => [row.sort_order, row.id]),
  );

  const subtopicRows: Array<{
    user_id: string;
    chapter_id: string;
    title: string;
    is_completed: boolean;
    completed_at: string | null;
    sort_order: number;
  }> = [];

  let keptTicks = 0;
  parsed.data.chapters.forEach((chapter, chapterIdx) => {
    const chapterId = chapterIdByOrder.get(chapterIdx);
    if (!chapterId) return;

    chapter.subtopics.forEach((title, subIdx) => {
      const key = normalizeTextKey(title);
      const wasCompleted = completedMap.has(key);
      if (wasCompleted) keptTicks += 1;

      subtopicRows.push({
        user_id: user.id,
        chapter_id: chapterId,
        title,
        is_completed: wasCompleted,
        completed_at: wasCompleted ? (completedMap.get(key) ?? nowIso) : null,
        sort_order: subIdx,
      });
    });
  });

  if (subtopicRows.length > 0) {
    const { error: insertSubsError } = await supabase
      .from("syllabus_subtopics")
      .insert(subtopicRows);

    if (insertSubsError) {
      return { ok: false, error: "Could not save syllabus subtopics." };
    }
  }

  revalidatePath("/syllabus");
  revalidatePath("/");
  return {
    ok: true,
    message: existingMatch
      ? `Updated "${parsed.data.course_name}" (${keptTicks} completed ticks kept).`
      : `Saved "${parsed.data.course_name}" with ${subtopicRows.length} subtopics.`,
  };
}

export async function toggleSubtopicAction(
  subtopicId: string,
  nextCompleted: boolean,
): Promise<SyllabusActionResult> {
  const parsed = uuidSchema.safeParse(subtopicId);
  if (!parsed.success) {
    return { ok: false, error: "Invalid subtopic ID." };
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
    return { ok: false, error: "Sign in again to update progress." };
  }

  const { error } = await supabase
    .from("syllabus_subtopics")
    .update({
      is_completed: Boolean(nextCompleted),
      completed_at: nextCompleted ? new Date().toISOString() : null,
    })
    .eq("id", parsed.data)
    .eq("user_id", user.id);

  if (error) {
    return { ok: false, error: "Could not update checkbox. Try again." };
  }

  revalidatePath("/syllabus");
  return { ok: true };
}

export async function toggleChapterSubtopicsAction(
  chapterId: string,
  nextCompleted: boolean,
): Promise<SyllabusActionResult> {
  const parsed = uuidSchema.safeParse(chapterId);
  if (!parsed.success) {
    return { ok: false, error: "Invalid chapter ID." };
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
    return { ok: false, error: "Sign in again to update progress." };
  }

  const { error } = await supabase
    .from("syllabus_subtopics")
    .update({
      is_completed: Boolean(nextCompleted),
      completed_at: nextCompleted ? new Date().toISOString() : null,
    })
    .eq("chapter_id", parsed.data)
    .eq("user_id", user.id);

  if (error) {
    return { ok: false, error: "Could not update chapter checkboxes." };
  }

  revalidatePath("/syllabus");
  return { ok: true };
}

export async function deleteSyllabusCourseAction(
  courseId: string,
): Promise<SyllabusActionResult> {
  const parsed = uuidSchema.safeParse(courseId);
  if (!parsed.success) {
    return { ok: false, error: "Invalid course ID." };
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
    return { ok: false, error: "Sign in again to delete a course." };
  }

  const { error } = await supabase
    .from("syllabus_courses")
    .delete()
    .eq("id", parsed.data)
    .eq("user_id", user.id);

  if (error) {
    return { ok: false, error: "Could not delete course." };
  }

  revalidatePath("/syllabus");
  return { ok: true, message: "Syllabus cleared for this course." };
}
