import { cache } from "react";
import type {
  ExamCourseOption,
  ExamItem,
  ExamsPageData,
} from "@/features/exams/types";
import { calculateProgress } from "@/features/syllabus/logic";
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
    };
  }

  const [examsRes, coursesRes, chaptersRes, subtopicsRes, settingsRes, keysRes] =
    await Promise.all([
      supabase
        .from("exams")
        .select(
          "id, title, exam_date, exam_time, room, syllabus_course_id, created_at",
        )
        .order("exam_date", { ascending: true }),
      supabase
        .from("syllabus_courses")
        .select("id, course_name, course_code")
        .order("course_name", { ascending: true }),
      supabase.from("syllabus_chapters").select("id, course_id"),
      supabase
        .from("syllabus_subtopics")
        .select("chapter_id, is_completed"),
      supabase.from("user_settings").select("timezone").maybeSingle(),
      supabase
        .from("user_api_keys")
        .select("provider")
        .in("provider", ["gemini", "groq"]),
    ]);

  if (examsRes.error) {
    const isPermissionDenied = examsRes.error.code === "42501";
    const isMissingTable =
      examsRes.error.code === "42P01" || examsRes.error.code === "PGRST205";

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
    };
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

  const courses: ExamCourseOption[] = (
    coursesRes.error ? [] : coursesRes.data ?? []
  ).map((course) => {
    const count = totals.get(course.id) ?? { completed: 0, total: 0 };
    const progress = calculateProgress(count.completed, count.total);
    return {
      id: course.id,
      course_name: course.course_name,
      course_code: course.course_code,
      completed: progress.completed,
      total: progress.total,
      percent: progress.percent,
    };
  });

  const providers = new Set((keysRes.data ?? []).map((row) => row.provider));

  return {
    status: "ok",
    exams: (examsRes.data ?? []) as ExamItem[],
    courses,
    userTimezone: settingsRes.error
      ? null
      : ((settingsRes.data?.timezone as string | null | undefined) ?? null),
    hasGeminiKey: providers.has("gemini"),
    hasGroqKey: providers.has("groq"),
  };
});
