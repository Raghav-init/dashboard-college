"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import {
  replaceTimetableSchema,
  type TimetableEntryInput,
} from "@/features/timetable/schema";
import {
  extractTimetableWithUserAi,
  type UploadedBinaryFile,
} from "@/lib/ai/extract-timetable";
import { createServerSupabaseClient } from "@/lib/supabase/server";

const ALLOWED_MIME_TYPES = new Set([
  "application/pdf",
  "image/png",
  "image/jpeg",
  "image/webp",
  "text/plain",
]);

const MAX_FILES = 6;
const MAX_UPLOAD_BYTES = 5 * 1024 * 1024; // 5 MB per file
const MAX_TOTAL_BYTES = 20 * 1024 * 1024; // 20 MB combined

export interface TimetableActionResult {
  ok: boolean;
  message?: string;
  error?: string;
}

export interface ExtractPreviewResult extends TimetableActionResult {
  entries?: TimetableEntryInput[];
  providerUsed?: "gemini" | "groq";
}

const uuidSchema = z.string().uuid("Invalid ID.");
const saturdayFollowDaySchema = z.union([
  z.null(),
  z.number().int().min(1).max(5),
]);

export async function extractTimetableUploadAction(
  formData: FormData,
): Promise<ExtractPreviewResult> {
  const supabase = await createServerSupabaseClient();
  if (!supabase) {
    return { ok: false, error: "Supabase is not configured." };
  }

  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();
  if (authError || !user) {
    return { ok: false, error: "Sign in again to upload a timetable." };
  }

  const pastedText = String(formData.get("timetableText") ?? "").trim();
  const rawFiles = formData
    .getAll("timetableFiles")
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
      if (content) {
        textParts.push(`--- File: ${file.name} ---\n${content}`);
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
        "Choose one or more timetable files (PDF, image, or TXT) or paste timetable text.",
    };
  }

  const result = await extractTimetableWithUserAi({
    userId: user.id,
    files: binaryFiles,
    textContent: textParts.join("\n\n") || undefined,
  });

  if (!result.ok) {
    return { ok: false, error: result.error };
  }

  const sourceCount = rawFiles.length > 0 ? rawFiles.length : 1;
  return {
    ok: true,
    entries: result.entries,
    providerUsed: result.providerUsed,
    message: `Found ${result.entries.length} classes from ${sourceCount} ${sourceCount === 1 ? "source" : "files"} using ${result.modelUsed}. Review and edit before saving.`,
  };
}

export async function replaceTimetableEntriesAction(
  entriesInput: unknown,
): Promise<TimetableActionResult> {
  const parsed = replaceTimetableSchema.safeParse(entriesInput);
  if (!parsed.success) {
    return {
      ok: false,
      error:
        parsed.error.issues[0]?.message ??
        "Fix invalid timetable rows before saving.",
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
    return { ok: false, error: "Sign in again to save your timetable." };
  }

  const { error: deleteError } = await supabase
    .from("timetable_entries")
    .delete()
    .eq("user_id", user.id);

  if (deleteError) {
    return {
      ok: false,
      error:
        "Could not update your timetable. Confirm migration 0003_stage2_timetable.sql has been run.",
    };
  }

  if (parsed.data.length > 0) {
    const rows = parsed.data.map((entry) => ({
      user_id: user.id,
      day_of_week: entry.day_of_week,
      start_time: entry.start_time,
      end_time: entry.end_time,
      subject: entry.subject,
      course_code: entry.course_code,
      room: entry.room,
      teacher: entry.teacher,
      is_lab: entry.is_lab,
      updated_at: new Date().toISOString(),
    }));

    const { error: insertError } = await supabase
      .from("timetable_entries")
      .insert(rows);

    if (insertError) {
      return {
        ok: false,
        error: "Could not save the new timetable entries. Please try again.",
      };
    }
  }

  revalidatePath("/timetable");
  revalidatePath("/");
  return {
    ok: true,
    message: `Saved ${parsed.data.length} classes to your timetable.`,
  };
}

export async function deleteTimetableEntryAction(
  entryId: string,
): Promise<TimetableActionResult> {
  const parsed = uuidSchema.safeParse(entryId);
  if (!parsed.success) {
    return { ok: false, error: "Invalid class ID." };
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
    return { ok: false, error: "Sign in again to delete a class." };
  }

  const { error } = await supabase
    .from("timetable_entries")
    .delete()
    .eq("id", parsed.data)
    .eq("user_id", user.id);

  if (error) {
    return { ok: false, error: "Could not delete class." };
  }

  revalidatePath("/timetable");
  revalidatePath("/");
  return { ok: true, message: "Class removed." };
}

export async function saveSaturdayFollowDayAction(
  dayValue: number | null,
): Promise<TimetableActionResult> {
  const parsed = saturdayFollowDaySchema.safeParse(dayValue);
  if (!parsed.success) {
    return { ok: false, error: "Choose Monday through Friday, or No classes." };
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
    return { ok: false, error: "Sign in again to update Saturday classes." };
  }

  const { error } = await supabase.from("user_settings").upsert(
    {
      user_id: user.id,
      saturday_follow_day: parsed.data,
      updated_at: new Date().toISOString(),
    },
    { onConflict: "user_id" },
  );

  if (error) {
    const isMissingColumn =
      error.code === "42703" || error.code === "PGRST204";
    return {
      ok: false,
      error: isMissingColumn
        ? "Run supabase/migrations/0005_saturday_follow_day.sql in Supabase SQL Editor, then try again."
        : "Could not save Saturday schedule setting. Please try again.",
    };
  }

  revalidatePath("/timetable");
  revalidatePath("/");
  return {
    ok: true,
    message:
      parsed.data === null
        ? "Saturday set to no classes."
        : "Saturday schedule updated.",
  };
}
