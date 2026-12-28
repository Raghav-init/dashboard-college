import { cache } from "react";
import type {
  ExamChapterOption,
  ExamCourseOption,
  ExamItem,
  ExamsPageData,
} from "@/features/exams/types";
import {
  calculateProgress,
  isLabSubjectTitle,
} from "@/features/syllabus/logic";
import { createServerSupabaseClient } from "@/lib/supabase/server";

export const loadExamsData = cache(async (): Promise<ExamsPageData> => {
  const supabase = await createServerSupabaseClient();
  if (!supabase) {
    return {
      status: "error",
      errorTitle: "Supabase is not configured",
      errorMessage:
        "Add NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY to your environment variables.",
      exams: [],
      courses: [],
      userTimezone: null,
      hasGeminiKey: false,
      hasGroqKey: false,
      scopeMigrationMissing: false,
    };
  }

  const [examsRes, coursesRes, chaptersRes, subtopicsRes, settingsRes, keysRes] =
    await Promise.all([
      supabase
        .from("exams")
        .select(
          "id, title, exam_date, exam_time, room, syllabus_course_id, covered_chapter_ids, created_at",
        )
        .order("exam_date", { ascending: true }),
      supabase
        .from("syllabus_courses")
        .select("id, course_name, course_code")
        .order("course_name", { ascending: true }),
      supabase
        .from("syllabus_chapters")
        .select("id, course_id, title, sort_order")
        .order("sort_order", { ascending: true }),
      supabase
        .from("syllabus_subtopics")
        .select("chapter_id, is_completed"),
      supabase.from("user_settings").select("timezone").maybeSingle(),
      supabase
        .from("user_api_keys")
        .select("provider")
        .in("provider", ["gemini", "groq"]),
    ]);

  let scopeMigrationMissing = false;
  let examsError = examsRes.error;
  let rawExams: Record<string, unknown>[] = (examsRes.data ?? []) as unknown as Record<
    string,
    unknown
  >[];

  // Fallback smoothly if 0012_exam_scope.sql has not been run yet
  if (
    examsError &&
    (examsError.code === "42703" || examsError.code === "PGRST204")
  ) {
    scopeMigrationMissing = true;
    const legacyRes = await supabase
      .from("exams")
      .select(
        "id, title, exam_date, exam_time, room, syllabus_course_id, created_at",
      )
      .order("exam_date", { ascending: true });
    examsError = legacyRes.error;
    rawExams = (legacyRes.data ?? []) as unknown as Record<string, unknown>[];
  }

  if (examsError) {
    const isPermissionDenied = examsError.code === "42501";
    const isMissingTable =
      examsError.code === "42P01" || examsError.code === "PGRST205";

    return {
      status: "error",
      errorTitle: isPermissionDenied
        ? "Database permission denied"
        : isMissingTable
          ? "Exams table is missing"
          : "Could not load exams",
      errorMessage:
        isPermissionDenied || isMissingTable
          ? "Run supabase/migrations/0010_stage5_todo_exams.sql in your Supabase SQL Editor, then refresh this page."
          : "The database query for your exams failed. Check your Supabase connection and try again.",
      exams: [],
      courses: [],
      userTimezone: null,
      hasGeminiKey: false,
      hasGroqKey: false,
      scopeMigrationMissing: false,
    };
  }

  const subtotalsByChapter = new Map<
    string,
    { completed: number; total: number }
  >();
  for (const sub of (
    subtopicsRes.error ? [] : subtopicsRes.data ?? []
  ) as Array<{ chapter_id: string; is_completed: boolean }>) {
    const current = subtotalsByChapter.get(sub.chapter_id) ?? {
      completed: 0,
      total: 0,
    };
    current.total += 1;
    if (sub.is_completed) current.completed += 1;
    subtotalsByChapter.set(sub.chapter_id, current);
  }

  const chaptersByCourse = new Map<string, ExamChapterOption[]>();
  for (const ch of (chaptersRes.error ? [] : chaptersRes.data ?? []) as Array<{
    id: string;
    course_id: string;
    title: string;
  }>) {
    const counts = subtotalsByChapter.get(ch.id) ?? { completed: 0, total: 0 };
    const list = chaptersByCourse.get(ch.course_id) ?? [];
    list.push({
      id: ch.id,
      title: ch.title,
      completed: counts.completed,
      total: counts.total,
    });
    chaptersByCourse.set(ch.course_id, list);
  }

  // Only include theory courses (skip any Lab / Practical courses)
  const courses: ExamCourseOption[] = (
    coursesRes.error ? [] : coursesRes.data ?? []
  )
    .filter((course) => !isLabSubjectTitle(course.course_name))
    .map((course) => {
      const chapters = chaptersByCourse.get(course.id) ?? [];
      const completed = chapters.reduce((sum, ch) => sum + ch.completed, 0);
      const total = chapters.reduce((sum, ch) => sum + ch.total, 0);
      const progress = calculateProgress(completed, total);
      return {
        id: course.id,
        course_name: course.course_name,
        course_code: course.course_code,
        completed: progress.completed,
        total: progress.total,
        percent: progress.percent,
        chapters,
      };
    });

  const exams: ExamItem[] = rawExams.map((row) => ({
    id: String(row.id),
    title: String(row.title),
    exam_date: String(row.exam_date),
    exam_time: (row.exam_time as string | null | undefined) ?? null,
    room: (row.room as string | null | undefined) ?? null,
    syllabus_course_id:
      (row.syllabus_course_id as string | null | undefined) ?? null,
    covered_chapter_ids: Array.isArray(row.covered_chapter_ids)
      ? row.covered_chapter_ids.map(String)
      : [],
    created_at: String(row.created_at),
  }));

  const providers = new Set((keysRes.data ?? []).map((row) => row.provider));

  return {
    status: "ok",
    exams,
    courses,
    userTimezone: settingsRes.error
      ? null
      : ((settingsRes.data?.timezone as string | null | undefined) ?? null),
    hasGeminiKey: providers.has("gemini"),
    hasGroqKey: providers.has("groq"),
    scopeMigrationMissing,
  };
});
