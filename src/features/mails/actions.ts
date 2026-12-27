"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import {
  DEFAULT_HACKATHON_TRACK,
  MAX_MAIL_RESORT_BATCH,
  type HackathonTrack,
  type MailCategory,
} from "@/features/mails/config";
import {
  mailHasUnmigratedCategory,
  shouldAutoHideMail,
  shouldPermanentlyDeleteHidden,
} from "@/features/mails/logic";
import {
  mailCategorySchema,
  mailFilterPromptSchema,
} from "@/features/mails/schema";
import {
  draftMailRuleWithUserAi,
  sortEmailWithUserAi,
} from "@/lib/ai/sort-email";
import { createServerSupabaseClient } from "@/lib/supabase/server";

const uuidSchema = z.string().uuid("Invalid email ID.");
const uuidArraySchema = z.array(uuidSchema).min(1).max(30);

export interface MailActionResult {
  ok: boolean;
  message?: string;
  error?: string;
}

export interface DraftRuleActionResult extends MailActionResult {
  rule?: string;
}

export interface ResortActionResult extends MailActionResult {
  sorted?: number;
  remaining?: number;
  skippedManual?: number;
}

export async function saveMailFilterPromptAction(
  promptInput: string,
): Promise<MailActionResult> {
  const parsed = mailFilterPromptSchema.safeParse(promptInput);
  if (!parsed.success) {
    return {
      ok: false,
      error:
        parsed.error.issues[0]?.message ?? "Check your filter instructions.",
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
    return { ok: false, error: "Sign in again to save filter instructions." };
  }

  const { error } = await supabase.from("user_settings").upsert(
    {
      user_id: user.id,
      mail_filter_prompt: parsed.data || null,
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
        ? "Run supabase/migrations/0009_mail_tabs_v2.sql in Supabase SQL Editor, then try again."
        : "Could not save your filter instructions.",
    };
  }

  revalidatePath("/mails");
  return {
    ok: true,
    message: parsed.data
      ? "Filter rules saved. They apply to all new and retried emails."
      : "Filter rules cleared.",
  };
}

export async function toggleMailReadAction(
  mailId: string,
  nextIsRead: boolean,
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
    return { ok: false, error: "Sign in again to update read status." };
  }

  const nowIso = new Date().toISOString();
  const { error } = await supabase
    .from("emails")
    .update({
      is_read: Boolean(nextIsRead),
      read_at: nextIsRead ? nowIso : null,
      updated_at: nowIso,
    })
    .eq("id", idCheck.data)
    .eq("user_id", user.id);

  if (error) {
    const isMissingColumn =
      error.code === "42703" || error.code === "PGRST204";
    return {
      ok: false,
      error: isMissingColumn
        ? "Run supabase/migrations/0009_mail_tabs_v2.sql in Supabase SQL Editor first."
        : "Could not update read status.",
    };
  }

  revalidatePath("/mails");
  return { ok: true };
}

export async function runMailCleanupAction(): Promise<MailActionResult> {
  const supabase = await createServerSupabaseClient();
  if (!supabase) {
    return { ok: false, error: "Supabase is not configured." };
  }

  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();
  if (authError || !user) {
    return { ok: false, error: "Sign in again to clean up expired mails." };
  }

  const [{ data: userMails, error: fetchError }, settingsRes] =
    await Promise.all([
      supabase
        .from("emails")
        .select(
          "id, is_hidden, hidden_at, prevent_auto_hide, deadline_date, event_date, received_at",
        )
        .eq("user_id", user.id),
      supabase
        .from("user_settings")
        .select("timezone")
        .eq("user_id", user.id)
        .maybeSingle(),
    ]);

  if (fetchError) {
    return { ok: false, error: "Could not load mails for cleanup." };
  }

  const now = new Date();
  const nowIso = now.toISOString();
  const userTimezone = settingsRes.error
    ? null
    : ((settingsRes.data?.timezone as string | null | undefined) ?? null);

  const idsToHide: string[] = [];
  const idsToDelete: string[] = [];

  for (const row of userMails ?? []) {
    if (shouldPermanentlyDeleteHidden(row, now)) {
      idsToDelete.push(row.id);
      continue;
    }
    if (shouldAutoHideMail(row, now, userTimezone).hide) {
      idsToHide.push(row.id);
    }
  }

  if (idsToHide.length > 0) {
    await supabase
      .from("emails")
      .update({
        is_hidden: true,
        hidden_at: nowIso,
        hidden_reason: "cleanup",
        updated_at: nowIso,
      })
      .eq("user_id", user.id)
      .in("id", idsToHide);
  }

  if (idsToDelete.length > 0) {
    await supabase
      .from("emails")
      .delete()
      .eq("user_id", user.id)
      .in("id", idsToDelete);
  }

  revalidatePath("/mails");
  return {
    ok: true,
    message:
      idsToHide.length === 0 && idsToDelete.length === 0
        ? "Everything is already clean — no expired mails found."
        : `Cleanup done: moved ${idsToHide.length} expired mail(s) to Hidden and deleted ${idsToDelete.length} older hidden mail(s).`,
  };
}

export async function hideMailsAction(
  mailIds: string[],
  reason: "user_rule" | "manual" = "manual",
): Promise<MailActionResult> {
  const idsCheck = uuidArraySchema.safeParse(mailIds);
  if (!idsCheck.success) {
    return { ok: false, error: "Select at least one email." };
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
    return { ok: false, error: "Sign in again to hide emails." };
  }

  const nowIso = new Date().toISOString();
  const { error } = await supabase
    .from("emails")
    .update({
      is_hidden: true,
      hidden_at: nowIso,
      hidden_reason: reason,
      needs_review: false,
      updated_at: nowIso,
    })
    .in("id", idsCheck.data)
    .eq("user_id", user.id);

  if (error) {
    return { ok: false, error: "Could not hide selected emails." };
  }

  revalidatePath("/mails");
  return {
    ok: true,
    message: `Moved ${idsCheck.data.length} email(s) to Hidden (auto-deleted after 7 days).`,
  };
}

export async function restoreMailAction(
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
    return { ok: false, error: "Sign in again to restore emails." };
  }

  const { error } = await supabase
    .from("emails")
    .update({
      is_hidden: false,
      hidden_at: null,
      hidden_reason: null,
      // Restored emails must never be auto-hidden again
      prevent_auto_hide: true,
      updated_at: new Date().toISOString(),
    })
    .eq("id", idCheck.data)
    .eq("user_id", user.id);

  if (error) {
    return { ok: false, error: "Could not restore email." };
  }

  revalidatePath("/mails");
  return {
    ok: true,
    message: "Email restored. It will never be auto-hidden again.",
  };
}

export async function draftMailRuleAction(
  mailIds: string[],
  intent: "move" | "hide",
  targetCategory?: string,
  targetHackathonTrack?: string | null,
): Promise<DraftRuleActionResult> {
  const idsCheck = uuidArraySchema.safeParse(mailIds);
  if (!idsCheck.success) {
    return { ok: false, error: "Select at least one email first." };
  }

  let parsedCategory: MailCategory | undefined;
  if (intent === "move") {
    const catCheck = mailCategorySchema.safeParse(targetCategory);
    if (!catCheck.success) {
      return { ok: false, error: "Choose a valid target tab." };
    }
    parsedCategory = catCheck.data;
  }

  const track: HackathonTrack | null =
    parsedCategory === "Hackathons"
      ? targetHackathonTrack === "Hardware"
        ? "Hardware"
        : DEFAULT_HACKATHON_TRACK
      : null;

  const supabase = await createServerSupabaseClient();
  if (!supabase) {
    return { ok: false, error: "Supabase is not configured." };
  }

  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();
  if (authError || !user) {
    return { ok: false, error: "Sign in again to draft a rule." };
  }

  const { data: rows, error } = await supabase
    .from("emails")
    .select("subject, sender, summary")
    .in("id", idsCheck.data)
    .eq("user_id", user.id)
    .limit(10);

  if (error || !rows || rows.length === 0) {
    return { ok: false, error: "Could not load selected emails." };
  }

  const drafted = await draftMailRuleWithUserAi({
    userId: user.id,
    intent,
    targetCategory: parsedCategory,
    targetHackathonTrack: track,
    samples: rows,
  });

  if (!drafted.ok) {
    return { ok: false, error: drafted.error };
  }

  return { ok: true, rule: drafted.rule };
}

export async function confirmMailRuleAction(input: {
  ruleText: string;
  mailIds: string[];
  intent: "move" | "hide";
  targetCategory?: string;
  targetHackathonTrack?: string | null;
}): Promise<MailActionResult> {
  const idsCheck = uuidArraySchema.safeParse(input.mailIds);
  if (!idsCheck.success) {
    return { ok: false, error: "No emails selected." };
  }

  const trimmedRule = input.ruleText.trim();
  const supabase = await createServerSupabaseClient();
  if (!supabase) {
    return { ok: false, error: "Supabase is not configured." };
  }

  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();
  if (authError || !user) {
    return { ok: false, error: "Sign in again to save this rule." };
  }

  const nowIso = new Date().toISOString();

  // Append rule to user's personal Filter rules if provided
  if (trimmedRule.length > 0) {
    const { data: settings } = await supabase
      .from("user_settings")
      .select("mail_filter_prompt")
      .eq("user_id", user.id)
      .maybeSingle();

    const existingPrompt =
      (settings?.mail_filter_prompt as string | null | undefined)?.trim() ?? "";
    const ruleLine = trimmedRule.startsWith("-")
      ? trimmedRule
      : `- ${trimmedRule}`;
    const combined = existingPrompt
      ? `${existingPrompt}\n${ruleLine}`
      : ruleLine;

    if (combined.length > 2000) {
      return {
        ok: false,
        error:
          "Filter rules exceed 2,000 characters. Shorten your existing rules first.",
      };
    }

    const { error: ruleError } = await supabase.from("user_settings").upsert(
      {
        user_id: user.id,
        mail_filter_prompt: combined,
        updated_at: nowIso,
      },
      { onConflict: "user_id" },
    );
    if (ruleError) {
      return { ok: false, error: "Could not save rule to Filter rules." };
    }
  }

  // Apply the action to the selected emails right away
  if (input.intent === "hide") {
    const { error: hideError } = await supabase
      .from("emails")
      .update({
        is_hidden: true,
        hidden_at: nowIso,
        hidden_reason: "user_rule",
        needs_review: false,
        updated_at: nowIso,
      })
      .in("id", idsCheck.data)
      .eq("user_id", user.id);

    if (hideError) {
      return { ok: false, error: "Rule saved, but failed to hide selected emails." };
    }
  } else {
    const catCheck = mailCategorySchema.safeParse(input.targetCategory);
    if (!catCheck.success) {
      return { ok: false, error: "Choose a valid target tab." };
    }
    const track: HackathonTrack | null =
      catCheck.data === "Hackathons"
        ? input.targetHackathonTrack === "Hardware"
          ? "Hardware"
          : DEFAULT_HACKATHON_TRACK
        : null;

    const { error: moveError } = await supabase
      .from("emails")
      .update({
        category: catCheck.data,
        categories: [catCheck.data],
        hackathon_track: track,
        needs_review: false,
        tabs_manually_set: true,
        updated_at: nowIso,
      })
      .in("id", idsCheck.data)
      .eq("user_id", user.id);

    if (moveError) {
      return { ok: false, error: "Rule saved, but failed to move selected emails." };
    }
  }

  revalidatePath("/mails");
  return {
    ok: true,
    message:
      input.intent === "hide"
        ? `Rule added and ${idsCheck.data.length} email(s) moved to Hidden.`
        : `Rule added and ${idsCheck.data.length} email(s) moved to ${input.targetCategory}.`,
  };
}

export async function resortExistingMailsAction(
  onlyUnmigrated = true,
): Promise<ResortActionResult> {
  const supabase = await createServerSupabaseClient();
  if (!supabase) {
    return { ok: false, error: "Supabase is not configured." };
  }

  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();
  if (authError || !user) {
    return { ok: false, error: "Sign in again to re-sort emails." };
  }

  const [{ data: allRows, error: fetchError }, { data: timetableRows }, settingsRes] =
    await Promise.all([
      supabase
        .from("emails")
        .select(
          "id, subject, sender, summary, category, categories, received_at, is_hidden, tabs_manually_set",
        )
        .eq("user_id", user.id)
        .eq("is_hidden", false)
        .order("received_at", { ascending: false })
        .limit(200),
      supabase
        .from("timetable_entries")
        .select("course_code, is_lab")
        .eq("user_id", user.id),
      supabase
        .from("user_settings")
        .select("mail_filter_prompt")
        .eq("user_id", user.id)
        .maybeSingle(),
    ]);

  if (fetchError) {
    return { ok: false, error: "Could not load existing emails to re-sort." };
  }

  const rows = allRows ?? [];
  const skippedManual = rows.filter((row) => Boolean(row.tabs_manually_set)).length;

  const candidates = rows.filter((row) => {
    if (row.tabs_manually_set) return false;
    if (!onlyUnmigrated) return true;
    return mailHasUnmigratedCategory({
      category: String(row.category ?? "Other"),
      categories: (row.categories as string[] | null) ?? [],
    });
  });

  if (candidates.length === 0) {
    return {
      ok: true,
      sorted: 0,
      remaining: 0,
      skippedManual,
      message: "All eligible emails are already sorted into the new tabs.",
    };
  }

  const courseCodes = Array.from(
    new Set(
      (timetableRows ?? [])
        .filter((row) => !row.is_lab && row.course_code)
        .map((row) => String(row.course_code).trim()),
    ),
  );
  const userFilterPrompt = settingsRes.error
    ? null
    : ((settingsRes.data?.mail_filter_prompt as string | null | undefined) ??
      null);

  const batch = candidates.slice(0, MAX_MAIL_RESORT_BATCH);
  let sorted = 0;
  let lastError = "";
  const nowIso = new Date().toISOString();

  for (const row of batch) {
    const result = await sortEmailWithUserAi({
      userId: user.id,
      subject: row.subject,
      sender: row.sender,
      sanitizedBody: row.summary ? `Summary: ${row.summary}` : "",
      receivedAt: row.received_at,
      courseCodes,
      userFilterPrompt,
      isMetadataOnlyResort: true,
    });

    if (result.ok) {
      const hiddenByRule = result.result.ignore;
      const { error: updateErr } = await supabase
        .from("emails")
        .update({
          category: result.result.category,
          categories: result.result.categories,
          hackathon_track: result.result.hackathon_track,
          course_code: result.result.course_code,
          summary: result.result.summary ?? row.summary,
          event_date: result.result.event_date,
          deadline_date: result.result.deadline_date,
          needs_review: hiddenByRule ? false : result.result.needs_review,
          is_hidden: hiddenByRule,
          hidden_at: hiddenByRule ? nowIso : null,
          hidden_reason: hiddenByRule ? "user_rule" : null,
          status: "sorted",
          updated_at: nowIso,
        })
        .eq("id", row.id)
        .eq("user_id", user.id)
        .eq("tabs_manually_set", false);

      if (!updateErr) sorted += 1;
    } else {
      lastError = result.error;
      break;
    }
  }

  revalidatePath("/mails");
  const remaining = Math.max(0, candidates.length - sorted);

  if (sorted === 0 && lastError) {
    return { ok: false, error: lastError, sorted: 0, remaining, skippedManual };
  }

  return {
    ok: true,
    sorted,
    remaining,
    skippedManual,
    message: lastError
      ? `Re-sorted ${sorted} email(s) before hitting an error: ${lastError}`
      : remaining > 0
        ? `Re-sorted ${sorted} email(s). ${remaining} remaining — click again to continue (${skippedManual} manual kept untouched).`
        : `Re-sorted ${sorted} email(s) (${skippedManual} manual kept untouched).`,
  };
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

  const [
    { data: waitingRows, error: fetchError },
    { data: timetableRows },
    settingsRes,
  ] = await Promise.all([
    supabase
      .from("emails")
      .select("id, subject, sender, received_at, body_sanitized")
      .eq("user_id", user.id)
      .eq("status", "waiting")
      .eq("is_hidden", false)
      .limit(MAX_MAIL_RESORT_BATCH),
    supabase
      .from("timetable_entries")
      .select("course_code, is_lab")
      .eq("user_id", user.id),
    supabase
      .from("user_settings")
      .select("mail_filter_prompt")
      .eq("user_id", user.id)
      .maybeSingle(),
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

  const userFilterPrompt = settingsRes.error
    ? null
    : ((settingsRes.data?.mail_filter_prompt as string | null | undefined) ??
      null);

  let sorted = 0;
  let hidden = 0;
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
      userFilterPrompt,
    });

    if (result.ok) {
      const hiddenByRule = result.result.ignore;
      const { error: updateError } = await supabase
        .from("emails")
        .update({
          summary: result.result.summary,
          category: result.result.category,
          categories: result.result.categories,
          hackathon_track: result.result.hackathon_track,
          course_code: result.result.course_code,
          event_date: result.result.event_date,
          deadline_date: result.result.deadline_date,
          needs_review: hiddenByRule ? false : result.result.needs_review,
          is_hidden: hiddenByRule,
          hidden_at: hiddenByRule ? nowIso : null,
          hidden_reason: hiddenByRule ? "user_rule" : null,
          status: "sorted",
          body_sanitized: null,
          last_error: null,
          updated_at: nowIso,
        })
        .eq("id", row.id)
        .eq("user_id", user.id);

      if (!updateError) {
        if (hiddenByRule) hidden += 1;
        else sorted += 1;
      }
    } else {
      lastError = result.error;
      break;
    }
  }

  revalidatePath("/mails");
  revalidatePath("/");

  if (sorted === 0 && hidden === 0 && lastError) {
    return { ok: false, error: lastError };
  }

  const hiddenNote = hidden > 0 ? `, moved ${hidden} to Hidden` : "";
  return {
    ok: true,
    message: lastError
      ? `Sorted ${sorted}${hiddenNote} before hitting an error: ${lastError}`
      : `Sorted ${sorted} email(s)${hiddenNote}.`,
  };
}
