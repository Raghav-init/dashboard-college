import { cache } from "react";
import { getDateStringInTimezone } from "@/features/mails/logic";
import {
  cleanSubjectDisplay,
  formatCompactDate,
  parseSenderDisplay,
} from "@/lib/display-format";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import type { QuickJumpSearchItem, ShellLiveData } from "./types";

const EMPTY_SHELL_DATA: ShellLiveData = {
  counts: {
    unreadMails: 0,
    upcomingDeadlines: 0,
    openTodos: 0,
  },
  searchItems: [],
};

export const loadShellLiveData = cache(async (): Promise<ShellLiveData> => {
  const supabase = await createServerSupabaseClient();
  if (!supabase) return EMPTY_SHELL_DATA;

  const settingsRes = await supabase
    .from("user_settings")
    .select("timezone")
    .maybeSingle();
  const timezone = settingsRes.error
    ? null
    : ((settingsRes.data?.timezone as string | null | undefined) ?? null);
  const todayStr = getDateStringInTimezone(new Date(), timezone);

  const [
    unreadMailsCountRes,
    openTodosRes,
    mailDeadlinesRes,
    examsRes,
    recentMailsRes,
  ] = await Promise.all([
    supabase
      .from("emails")
      .select("id", { count: "exact", head: true })
      .eq("is_hidden", false)
      .eq("is_read", false),
    supabase
      .from("todos")
      .select("id, title, due_date")
      .eq("is_completed", false)
      .order("due_date", { ascending: true, nullsFirst: false })
      .limit(100),
    supabase
      .from("emails")
      .select("id, subject, deadline_date")
      .eq("is_hidden", false)
      .not("deadline_date", "is", null)
      .gte("deadline_date", todayStr)
      .order("deadline_date", { ascending: true })
      .limit(50),
    supabase
      .from("exams")
      .select("id, title, exam_date")
      .gte("exam_date", todayStr)
      .order("exam_date", { ascending: true })
      .limit(30),
    supabase
      .from("emails")
      .select("id, subject, sender, received_at, category")
      .eq("is_hidden", false)
      .order("received_at", { ascending: false })
      .limit(20),
  ]);

  const openTodos = openTodosRes.error ? [] : openTodosRes.data ?? [];
  const mailDeadlines = mailDeadlinesRes.error
    ? []
    : mailDeadlinesRes.data ?? [];
  const exams = examsRes.error ? [] : examsRes.data ?? [];
  const recentMails = recentMailsRes.error ? [] : recentMailsRes.data ?? [];

  const datedOpenTodos = openTodos.filter(
    (todo) => typeof todo.due_date === "string" && todo.due_date >= todayStr,
  );

  const searchItems: QuickJumpSearchItem[] = [];

  for (const todo of datedOpenTodos.slice(0, 8)) {
    searchItems.push({
      id: `todo-${todo.id}`,
      kind: "deadline",
      title: String(todo.title),
      subtitle: `Task · Due ${formatCompactDate(todo.due_date)}`,
      href: "/todo",
    });
  }

  for (const exam of exams.slice(0, 6)) {
    searchItems.push({
      id: `exam-${exam.id}`,
      kind: "deadline",
      title: String(exam.title),
      subtitle: `Exam · ${formatCompactDate(exam.exam_date)}`,
      href: "/exams",
    });
  }

  for (const item of mailDeadlines.slice(0, 10)) {
    const cleaned = cleanSubjectDisplay(item.subject);
    searchItems.push({
      id: `deadline-mail-${item.id}`,
      kind: "deadline",
      title: cleaned,
      subtitle: `Mail deadline · Due ${formatCompactDate(item.deadline_date)}`,
      href: "/deadlines",
    });
  }

  for (const mail of recentMails) {
    const cleaned = cleanSubjectDisplay(mail.subject);
    const sender = parseSenderDisplay(mail.sender).displayName;
    searchItems.push({
      id: `mail-${mail.id}`,
      kind: "mail",
      title: cleaned,
      subtitle: `${sender} · ${formatCompactDate(mail.received_at)}`,
      href: "/mails",
    });
  }

  return {
    counts: {
      unreadMails: unreadMailsCountRes.error
        ? 0
        : (unreadMailsCountRes.count ?? 0),
      openTodos: openTodos.length,
      upcomingDeadlines:
        datedOpenTodos.length + mailDeadlines.length + exams.length,
    },
    searchItems,
  };
});
