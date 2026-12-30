import { cache } from "react";
import type {
  MailDeadlineItem,
  TodoItem,
  TodoPageData,
} from "@/features/todo/types";
import {
  extractGmailAccountIndex,
  getSafeGmailUrl,
} from "@/features/mails/privacy";
import { createServerSupabaseClient } from "@/lib/supabase/server";

export const loadTodoData = cache(async (): Promise<TodoPageData> => {
  const supabase = await createServerSupabaseClient();
  if (!supabase) {
    return {
      status: "error",
      errorTitle: "Supabase is not configured",
      errorMessage:
        "Add NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY to your environment variables.",
      todos: [],
      mailDeadlines: [],
      userTimezone: null,
    };
  }

  const [todosRes, mailRes, settingsRes] = await Promise.all([
    supabase
      .from("todos")
      .select(
        "id, title, notes, due_date, priority, is_completed, completed_at, created_at",
      )
      .order("created_at", { ascending: false })
      .limit(300),
    supabase
      .from("emails")
      .select("id, subject, summary, deadline_date, gmail_url, course_code, is_read")
      .not("deadline_date", "is", null)
      .eq("is_hidden", false)
      .order("deadline_date", { ascending: true })
      .limit(100),
    supabase
      .from("user_settings")
      .select("timezone, mail_filter_prompt")
      .maybeSingle(),
  ]);

  if (todosRes.error) {
    const isPermissionDenied = todosRes.error.code === "42501";
    const isMissingTable =
      todosRes.error.code === "42P01" || todosRes.error.code === "PGRST205";

    return {
      status: "error",
      errorTitle: isPermissionDenied
        ? "Database permission denied"
        : isMissingTable
          ? "To-do table is missing"
          : "Could not load to-do list",
      errorMessage:
        isPermissionDenied || isMissingTable
          ? "Run supabase/migrations/0010_stage5_todo_exams.sql in your Supabase SQL Editor, then refresh this page."
          : "The database query for your tasks failed. Check your Supabase connection and try again.",
      todos: [],
      mailDeadlines: [],
      userTimezone: null,
    };
  }

  const gmailAccountIndex = settingsRes.error
    ? null
    : extractGmailAccountIndex(
        settingsRes.data?.mail_filter_prompt as string | null | undefined,
      );

  let rawMails: MailDeadlineItem[] = mailRes.error
    ? []
    : ((mailRes.data ?? []) as MailDeadlineItem[]);

  if (mailRes.error) {
    const legacyMailRes = await supabase
      .from("emails")
      .select("id, subject, summary, deadline_date, gmail_url, course_code")
      .not("deadline_date", "is", null)
      .eq("is_hidden", false)
      .order("deadline_date", { ascending: true })
      .limit(100);
    if (!legacyMailRes.error) {
      rawMails = (legacyMailRes.data ?? []) as MailDeadlineItem[];
    }
  }

  const mailDeadlines = rawMails.map((row) => ({
    ...row,
    gmail_url: getSafeGmailUrl(
      (row.gmail_url as string | null | undefined) ?? null,
      gmailAccountIndex,
    ),
  }));

  return {
    status: "ok",
    todos: (todosRes.data ?? []) as TodoItem[],
    mailDeadlines,
    userTimezone: settingsRes.error
      ? null
      : ((settingsRes.data?.timezone as string | null | undefined) ?? null),
  };
});
