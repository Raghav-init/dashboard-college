"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { mailCategorySchema } from "@/features/mails/schema";
import { sortEmailWithUserAi } from "@/lib/ai/sort-email";
import { createServerSupabaseClient } from "@/lib/supabase/server";

const uuidSchema = z.string().uuid("Invalid email ID.");

export interface MailActionResult {
  ok: boolean;
  message?: string;
  error?: string;
}

export async function moveMailCategoryAction(
  mailId: string,
  nextCategory: string,
): Promise<MailActionResult> {
  const idCheck = uuidSchema.safeParse(mailId);
  const categoryCheck = mailCategorySchema.safeParse(nextCategory);

  if (!idCheck.success || !categoryCheck.success) {
    return { ok: false, error: "Invalid email or category." };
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
    return { ok: false, error: "Sign in again to move emails." };
  }

  const { error } = await supabase
    .from("emails")
    .update({
      category: categoryCheck.data,
      needs_review: false,
      updated_at: new Date().toISOString(),
    })
    .eq("id", idCheck.data)
    .eq("user_id", user.id);

  if (error) {
    return { ok: false, error: "Could not move this email." };
  }

  revalidatePath("/mails");
  return { ok: true, message: `Moved to ${categoryCheck.data}.` };
}

export async function deleteMailAction(
  mailId: string,
): Promise<MailActionResult> {
  const idCheck = uuidSchema.safeParse(mailId);
  if (!idCheck.success) {
    return { ok: false, error: "Invalid email ID." };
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
    return { ok: false, error: "Sign in again to delete emails." };
  }

  const { error } = await supabase
    .from("emails")
    .delete()
    .eq("id", idCheck.data)
    .eq("user_id", user.id);

  if (error) {
    return { ok: false, error: "Could not delete this email." };
  }

  revalidatePath("/mails");
  return { ok: true, message: "Email deleted." };
}

export async function retryWaitingMailsAction(): Promise<MailActionResult> {
  const supabase = await createServerSupabaseClient();
  if (!supabase) {
    return { ok: false, error: "Supabase is not configured." };
  }

  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();
  if (authError || !user) {
    return { ok: false, error: "Sign in again to retry sorting." };
  }

  const [{ data: waitingRows, error: fetchError }, { data: timetableRows }] =
    await Promise.all([
      supabase
        .from("emails")
        .select(
          "id, subject, sender, received_at, body_sanitized",
        )
        .eq("user_id", user.id)
        .eq("status", "waiting")
        .limit(15),
      supabase
        .from("timetable_entries")
        .select("course_code, is_lab")
        .eq("user_id", user.id),
    ]);

  if (fetchError) {
    return { ok: false, error: "Could not load waiting emails." };
  }

  if (!waitingRows || waitingRows.length === 0) {
    return { ok: true, message: "No waiting emails right now." };
  }

  const courseCodes = Array.from(
    new Set(
      (timetableRows ?? [])
        .filter((row) => !row.is_lab && row.course_code)
        .map((row) => String(row.course_code).trim()),
    ),
  );

  let sorted = 0;
  let lastError = "";
  const nowIso = new Date().toISOString();

  for (const row of waitingRows) {
    const result = await sortEmailWithUserAi({
      userId: user.id,
      subject: row.subject,
      sender: row.sender,
      sanitizedBody: row.body_sanitized ?? "",
      receivedAt: row.received_at,
      courseCodes,
    });

    if (result.ok) {
      const { error: updateError } = await supabase
        .from("emails")
        .update({
          summary: result.result.summary,
          category: result.result.category,
          course_code: result.result.course_code,
          event_date: result.result.event_date,
          deadline_date: result.result.deadline_date,
          needs_review: result.result.needs_review,
          status: "sorted",
          body_sanitized: null,
          last_error: null,
          updated_at: nowIso,
        })
        .eq("id", row.id)
        .eq("user_id", user.id);

      if (!updateError) sorted += 1;
    } else {
      lastError = result.error;
      break;
    }
  }

  revalidatePath("/mails");
  revalidatePath("/");

  if (sorted === 0 && lastError) {
    return { ok: false, error: lastError };
  }

  return {
    ok: true,
    message:
      lastError
        ? `Sorted ${sorted} email(s) before hitting an error: ${lastError}`
        : `Sorted ${sorted} waiting email(s).`,
  };
}
