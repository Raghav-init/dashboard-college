import { cache } from "react";
import {
  getUniqueMailCourseCodes,
  normalizeMailCategories,
} from "@/features/mails/logic";
import type {
  MailItem,
  MailsPageData,
  MailSyncStatus,
} from "@/features/mails/types";
import { getCurrentUser } from "@/lib/supabase/auth";
import { createServerSupabaseClient } from "@/lib/supabase/server";

const V2_EMAIL_SELECT =
  "id, gmail_message_id, subject, sender, summary, category, categories, hackathon_track, course_code, received_at, event_date, deadline_date, gmail_url, needs_review, status, is_read, read_at, is_hidden, hidden_at, hidden_reason, prevent_auto_hide, tabs_manually_set, last_error";

const V1_EMAIL_SELECT =
  "id, gmail_message_id, subject, sender, summary, category, course_code, received_at, event_date, deadline_date, gmail_url, needs_review, status, last_error";

function mapRowToMailItem(row: Record<string, unknown>): MailItem {
  const category = String(row.category ?? "Other");
  return {
    id: String(row.id),
    gmail_message_id: String(row.gmail_message_id ?? ""),
    subject: String(row.subject ?? "(No subject)"),
    sender: (row.sender as string | null | undefined) ?? null,
    summary: (row.summary as string | null | undefined) ?? null,
    category,
    categories: normalizeMailCategories(
      row.categories as string[] | null | undefined,
      category,
    ),
    hackathon_track:
      row.hackathon_track === "Hardware" || row.hackathon_track === "Software"
        ? row.hackathon_track
        : null,
    course_code: (row.course_code as string | null | undefined) ?? null,
    received_at: String(row.received_at ?? new Date().toISOString()),
    event_date: (row.event_date as string | null | undefined) ?? null,
    deadline_date: (row.deadline_date as string | null | undefined) ?? null,
    gmail_url: (row.gmail_url as string | null | undefined) ?? null,
    needs_review: Boolean(row.needs_review),
    status: row.status === "waiting" ? "waiting" : "sorted",
    is_read: Boolean(row.is_read),
    read_at: (row.read_at as string | null | undefined) ?? null,
    is_hidden: Boolean(row.is_hidden),
    hidden_at: (row.hidden_at as string | null | undefined) ?? null,
    hidden_reason:
      (row.hidden_reason as MailItem["hidden_reason"] | undefined) ?? null,
    prevent_auto_hide: Boolean(row.prevent_auto_hide),
    tabs_manually_set: Boolean(row.tabs_manually_set),
    last_error: (row.last_error as string | null | undefined) ?? null,
  };
}

export const loadMailsData = cache(async (): Promise<MailsPageData> => {
  const supabase = await createServerSupabaseClient();
  if (!supabase) {
    return {
      status: "error",
      errorTitle: "Supabase is not configured",
      errorMessage:
        "Add NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY to your environment variables.",
      userId: null,
      userTimezone: null,
      emails: [],
      syncStatus: null,
      courseCodes: [],
      mailFilterPrompt: "",
      hasActiveSyncToken: false,
      hasGeminiKey: false,
      hasGroqKey: false,
      migrationV2Missing: false,
    };
  }

  const [user, mailsRes, statusRes, tokenRes, keysRes, timetableRes, settingsRes] =
    await Promise.all([
      getCurrentUser(),
      supabase
        .from("emails")
        .select(V2_EMAIL_SELECT)
        .order("received_at", { ascending: false })
        .limit(500),
      supabase
        .from("mail_sync_status")
        .select(
          "last_success_at, last_attempt_at, last_synced_count, last_error",
        )
        .maybeSingle(),
      supabase
        .from("user_sync_tokens")
        .select("id")
        .is("revoked_at", null)
        .limit(1)
        .maybeSingle(),
      supabase
        .from("user_api_keys")
        .select("provider")
        .in("provider", ["gemini", "groq"]),
      supabase.from("timetable_entries").select("course_code, is_lab"),
      supabase
        .from("user_settings")
        .select("mail_filter_prompt, timezone")
        .maybeSingle(),
    ]);

  let migrationV2Missing = false;
  let emailRows: Record<string, unknown>[] = [];
  let mailsError = mailsRes.error;

  // Fallback gracefully if 0009_mail_tabs_v2.sql hasn't been run yet
  if (
    mailsError &&
    (mailsError.code === "42703" || mailsError.code === "PGRST204")
  ) {
    migrationV2Missing = true;
    const legacyRes = await supabase
      .from("emails")
      .select(V1_EMAIL_SELECT)
      .order("received_at", { ascending: false })
      .limit(500);
    mailsError = legacyRes.error;
    emailRows = (legacyRes.data ?? []) as unknown as Record<string, unknown>[];
  } else {
    emailRows = (mailsRes.data ?? []) as unknown as Record<string, unknown>[];
  }

  const firstError = mailsError ?? statusRes.error;
  if (firstError) {
    const isPermissionDenied = firstError.code === "42501";
    const isMissingTable =
      firstError.code === "42P01" || firstError.code === "PGRST205";

    return {
      status: "error",
      errorTitle: isPermissionDenied
        ? "Database permission denied"
        : isMissingTable
          ? "Mails tables are missing"
          : "Could not load emails",
      errorMessage:
        isPermissionDenied || isMissingTable
          ? "Run supabase/migrations/0007_stage4_mails.sql and 0009_mail_tabs_v2.sql in your Supabase SQL Editor, then refresh this page."
          : "The database query for your emails failed. Check your Supabase connection and try again.",
      userId: user?.id ?? null,
      userTimezone: null,
      emails: [],
      syncStatus: null,
      courseCodes: [],
      mailFilterPrompt: "",
      hasActiveSyncToken: false,
      hasGeminiKey: false,
      hasGroqKey: false,
      migrationV2Missing: false,
    };
  }

  const emails = emailRows.map(mapRowToMailItem);
  const timetableCodes = (timetableRes.data ?? [])
    .filter((row) => !row.is_lab && row.course_code)
    .map((row) => String(row.course_code));

  const providers = new Set((keysRes.data ?? []).map((row) => row.provider));
  const mailFilterPrompt = settingsRes.error
    ? ""
    : ((settingsRes.data?.mail_filter_prompt as string | null | undefined) ??
      "");
  const userTimezone = settingsRes.error
    ? null
    : ((settingsRes.data?.timezone as string | null | undefined) ?? null);

  return {
    status: "ok",
    userId: user?.id ?? null,
    userTimezone,
    emails,
    syncStatus: (statusRes.data as MailSyncStatus | null) ?? null,
    courseCodes: getUniqueMailCourseCodes(emails, timetableCodes),
    mailFilterPrompt,
    hasActiveSyncToken: Boolean(tokenRes.data?.id),
    hasGeminiKey: providers.has("gemini"),
    hasGroqKey: providers.has("groq"),
    migrationV2Missing,
  };
});
