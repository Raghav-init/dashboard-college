import { cache } from "react";
import { getUniqueMailCourseCodes } from "@/features/mails/logic";
import type {
  MailItem,
  MailsPageData,
  MailSyncStatus,
} from "@/features/mails/types";
import { createServerSupabaseClient } from "@/lib/supabase/server";

export const loadMailsData = cache(async (): Promise<MailsPageData> => {
  const supabase = await createServerSupabaseClient();
  if (!supabase) {
    return {
      status: "error",
      errorTitle: "Supabase is not configured",
      errorMessage:
        "Add NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY to your environment variables.",
      emails: [],
      syncStatus: null,
      courseCodes: [],
      mailFilterPrompt: "",
      hasActiveSyncToken: false,
      hasGeminiKey: false,
      hasGroqKey: false,
    };
  }

  const [mailsRes, statusRes, tokenRes, keysRes, timetableRes, settingsRes] =
    await Promise.all([
      supabase
        .from("emails")
        .select(
          "id, gmail_message_id, subject, sender, summary, category, course_code, received_at, event_date, deadline_date, gmail_url, needs_review, status, last_error",
        )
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
        .select("mail_filter_prompt")
        .maybeSingle(),
    ]);

  const firstError = mailsRes.error ?? statusRes.error;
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
          ? "Run supabase/migrations/0007_stage4_mails.sql in your Supabase SQL Editor, then refresh this page."
          : "The database query for your emails failed. Check your Supabase connection and try again.",
      emails: [],
      syncStatus: null,
      courseCodes: [],
      mailFilterPrompt: "",
      hasActiveSyncToken: false,
      hasGeminiKey: false,
      hasGroqKey: false,
    };
  }

  const emails = (mailsRes.data ?? []) as MailItem[];
  const timetableCodes = (timetableRes.data ?? [])
    .filter((row) => !row.is_lab && row.course_code)
    .map((row) => String(row.course_code));

  const providers = new Set((keysRes.data ?? []).map((row) => row.provider));
  const mailFilterPrompt = settingsRes.error
    ? ""
    : ((settingsRes.data?.mail_filter_prompt as string | null | undefined) ??
      "");

  return {
    status: "ok",
    emails,
    syncStatus: (statusRes.data as MailSyncStatus | null) ?? null,
    courseCodes: getUniqueMailCourseCodes(emails, timetableCodes),
    mailFilterPrompt,
    hasActiveSyncToken: Boolean(tokenRes.data?.id),
    hasGeminiKey: providers.has("gemini"),
    hasGroqKey: providers.has("groq"),
  };
});
