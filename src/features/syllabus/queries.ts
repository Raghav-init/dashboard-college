import { cache } from "react";
import { extractTheoryCoursesFromTimetable } from "@/features/syllabus/logic";
import type {
  SyllabusChapter,
  SyllabusCourse,
  SyllabusPageData,
  SyllabusSubtopic,
} from "@/features/syllabus/types";
import { createServerSupabaseClient } from "@/lib/supabase/server";

export const loadSyllabusData = cache(async (): Promise<SyllabusPageData> => {
  const supabase = await createServerSupabaseClient();
  if (!supabase) {
    return {
      status: "error",
      errorTitle: "Supabase is not configured",
      errorMessage:
        "Add NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY to your environment variables.",
      theoryCourses: [],
      courses: [],
      hasGeminiKey: false,
      hasGroqKey: false,
      timetableMissingMigration: false,
    };
  }

  const [timetableRes, coursesRes, chaptersRes, subtopicsRes, keysRes] =
    await Promise.all([
      supabase
        .from("timetable_entries")
        .select("subject, course_code, is_lab"),
      supabase
        .from("syllabus_courses")
        .select("id, course_name, course_code, created_at, updated_at")
        .order("course_name", { ascending: true }),
      supabase
        .from("syllabus_chapters")
        .select("id, course_id, title, sort_order")
        .order("sort_order", { ascending: true }),
      supabase
        .from("syllabus_subtopics")
        .select("id, chapter_id, title, is_completed, completed_at, sort_order")
        .order("sort_order", { ascending: true }),
      supabase
        .from("user_api_keys")
        .select("provider")
        .in("provider", ["gemini", "groq"]),
    ]);

  const firstError =
    coursesRes.error ?? chaptersRes.error ?? subtopicsRes.error;

  if (firstError) {
    const isPermissionDenied = firstError.code === "42501";
    const isMissingTable =
      firstError.code === "42P01" || firstError.code === "PGRST205";

    return {
      status: "error",
      errorTitle: isPermissionDenied
        ? "Database permission denied"
        : isMissingTable
          ? "Syllabus tables are missing"
          : "Could not load syllabus",
      errorMessage: isPermissionDenied
        ? "Run supabase/migrations/0006_stage3_syllabus.sql in your Supabase SQL Editor, then refresh this page."
        : isMissingTable
          ? "Run supabase/migrations/0006_stage3_syllabus.sql in your Supabase SQL Editor, then refresh this page."
          : "The database query for your syllabus failed. Check your Supabase connection and try again.",
      theoryCourses: [],
      courses: [],
      hasGeminiKey: false,
      hasGroqKey: false,
      timetableMissingMigration: false,
    };
  }

  const timetableMissingMigration = Boolean(
    timetableRes.error &&
      (timetableRes.error.code === "42P01" ||
        timetableRes.error.code === "PGRST205"),
  );

  const theoryCourses = timetableRes.error
    ? []
    : extractTheoryCoursesFromTimetable(
        (timetableRes.data ?? []) as Array<{
          subject: string;
          course_code: string | null;
          is_lab: boolean;
        }>,
      );

  const subtopicsByChapter = new Map<string, SyllabusSubtopic[]>();
  for (const row of (subtopicsRes.data ?? []) as SyllabusSubtopic[]) {
    const list = subtopicsByChapter.get(row.chapter_id) ?? [];
    list.push(row);
    subtopicsByChapter.set(row.chapter_id, list);
  }

  const chaptersByCourse = new Map<string, SyllabusChapter[]>();
  for (const row of (chaptersRes.data ?? []) as Omit<
    SyllabusChapter,
    "subtopics"
  >[]) {
    const chapter: SyllabusChapter = {
      ...row,
      subtopics: subtopicsByChapter.get(row.id) ?? [],
    };
    const list = chaptersByCourse.get(row.course_id) ?? [];
    list.push(chapter);
    chaptersByCourse.set(row.course_id, list);
  }

  const courses: SyllabusCourse[] = (
    (coursesRes.data ?? []) as Omit<SyllabusCourse, "chapters">[]
  ).map((course) => ({
    ...course,
    chapters: chaptersByCourse.get(course.id) ?? [],
  }));

  const providers = new Set((keysRes.data ?? []).map((row) => row.provider));

  return {
    status: "ok",
    theoryCourses,
    courses,
    hasGeminiKey: providers.has("gemini"),
    hasGroqKey: providers.has("groq"),
    timetableMissingMigration,
  };
});
