import { cache } from "react";
import {
  groupDeadlinesBySource,
  type RawExamForDeadlines,
  type RawMailForDeadlines,
  type RawTodoForDeadlines,
} from "@/features/deadlines/logic";
import type { SegregatedDeadlinesData } from "@/features/deadlines/types";
import { getDateStringInTimezone } from "@/features/mails/logic";
import {
  extractGmailAccountIndex,
  getSafeGmailUrl,
} from "@/features/mails/privacy";
import { calculateProgress } from "@/features/syllabus/logic";
import { createServerSupabaseClient } from "@/lib/supabase/server";

export const loadSegregatedDeadlines = cache(
  async (): Promise<SegregatedDeadlinesData> => {
    const fallbackToday = getDateStringInTimezone(new Date(), null);
    const supabase = await createServerSupabaseClient();

    if (!supabase) {
      return {
        status: "error",
        errorTitle: "Supabase is not configured",
        errorMessage:
          "Add NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY to your environment variables.",
        todayStr: fallbackToday,
        todos: [],
        exams: [],
        mailGroups: [],
        missingTodosOrExamsMigration: false,
        missingMailsMigration: false,
      };
    }

    const [settingsRes, todosRes, examsRes, coursesRes, chaptersRes, subtopicsRes, mailsRes] =
      await Promise.all([
        supabase
          .from("user_settings")
          .select("timezone, mail_filter_prompt")
          .maybeSingle(),
        supabase
          .from("todos")
          .select("id, title, notes, due_date, priority, is_completed")
          .eq("is_completed", false)
          .not("due_date", "is", null)
          .order("due_date", { ascending: true })
          .limit(300),
        supabase
          .from("exams")
          .select("id, title, exam_date, exam_time, room, syllabus_course_id")
          .order("exam_date", { ascending: true })
          .limit(200),
        supabase.from("syllabus_courses").select("id, course_name, course_code"),
        supabase.from("syllabus_chapters").select("id, course_id"),
        supabase
          .from("syllabus_subtopics")
          .select("chapter_id, is_completed"),
        supabase
          .from("emails")
          .select(
            "id, subject, summary, deadline_date, gmail_url, course_code, category, categories",
          )
          .eq("is_hidden", false)
          .not("deadline_date", "is", null)
          .order("deadline_date", { ascending: true })
          .limit(300),
      ]);

    const timezone = settingsRes.error
      ? null
      : ((settingsRes.data?.timezone as string | null | undefined) ?? null);
    const gmailAccountIndex = settingsRes.error
      ? null
      : extractGmailAccountIndex(
          settingsRes.data?.mail_filter_prompt as string | null | undefined,
        );
    const todayStr = getDateStringInTimezone(new Date(), timezone);

    const isMissingError = (err: { code?: string } | null) =>
      Boolean(
        err &&
          (err.code === "42P01" ||
            err.code === "PGRST205" ||
            err.code === "42501"),
      );

    const missingTodosOrExamsMigration =
      isMissingError(todosRes.error) || isMissingError(examsRes.error);
    const missingMailsMigration = isMissingError(mailsRes.error);

    // Fallback if older emails table does not yet have `categories` column.
    let rawMails: RawMailForDeadlines[] = mailsRes.error
      ? []
      : ((mailsRes.data ?? []) as RawMailForDeadlines[]);

    if (mailsRes.error && !missingMailsMigration) {
      const legacyMailRes = await supabase
        .from("emails")
        .select(
          "id, subject, summary, deadline_date, gmail_url, course_code, category",
        )
        .eq("is_hidden", false)
        .not("deadline_date", "is", null)
        .order("deadline_date", { ascending: true })
        .limit(300);

      if (!legacyMailRes.error) {
        rawMails = (legacyMailRes.data ?? []).map((row) => ({
          id: row.id,
          subject: row.subject,
          summary: row.summary,
          deadline_date: row.deadline_date,
          gmail_url: row.gmail_url,
          course_code: row.course_code,
          category: row.category,
          categories: null,
        }));
      }
    }

    const chapterToCourse = new Map<string, string>();
    for (const ch of (chaptersRes.error ? [] : chaptersRes.data ?? []) as Array<{
      id: string;
      course_id: string;
    }>) {
      chapterToCourse.set(ch.id, ch.course_id);
    }

    const totals = new Map<string, { completed: number; total: number }>();
    for (const sub of (
      subtopicsRes.error ? [] : subtopicsRes.data ?? []
    ) as Array<{ chapter_id: string; is_completed: boolean }>) {
      const courseId = chapterToCourse.get(sub.chapter_id);
      if (!courseId) continue;
      const current = totals.get(courseId) ?? { completed: 0, total: 0 };
      current.total += 1;
      if (sub.is_completed) current.completed += 1;
      totals.set(courseId, current);
    }

    const courseProgressMap = new Map<string, { name: string; percent: number }>();
    for (const course of (
      coursesRes.error ? [] : coursesRes.data ?? []
    ) as Array<{ id: string; course_name: string; course_code: string | null }>) {
      const count = totals.get(course.id) ?? { completed: 0, total: 0 };
      const progress = calculateProgress(count.completed, count.total);
      courseProgressMap.set(course.id, {
        name: course.course_code
          ? `${course.course_code} — ${course.course_name}`
          : course.course_name,
        percent: progress.percent,
      });
    }

    // Rewrite Gmail links to the user's preferred Google account slot (/u/N/)
    const normalizedMails = rawMails.map((mail) => ({
      ...mail,
      gmail_url: getSafeGmailUrl(mail.gmail_url, gmailAccountIndex),
    }));

    const grouped = groupDeadlinesBySource({
      todayStr,
      todos: (todosRes.error ? [] : todosRes.data ?? []) as RawTodoForDeadlines[],
      exams: (examsRes.error ? [] : examsRes.data ?? []) as RawExamForDeadlines[],
      mails: normalizedMails,
      courseProgressMap,
    });

    return {
      status: "ok",
      todayStr,
      todos: grouped.todos,
      exams: grouped.exams,
      mailGroups: grouped.mailGroups,
      missingTodosOrExamsMigration,
      missingMailsMigration,
    };
  },
);
