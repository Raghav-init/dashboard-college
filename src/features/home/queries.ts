import { cache } from "react";
import { getExamCountdown } from "@/features/exams/logic";
import { getDateStringInTimezone } from "@/features/mails/logic";
import { calculateProgress } from "@/features/syllabus/logic";
import {
  getCurrentAndNextClass,
  getZonedDateInfo,
  resolveDaySchedule,
} from "@/features/timetable/logic";
import type {
  CurrentAndNextClass,
  DayOfWeek,
  TimetableEntry,
  TimetableOverride,
} from "@/features/timetable/types";
import { parseCoordinateValue } from "@/features/weather/logic";
import { createServerSupabaseClient } from "@/lib/supabase/server";

export interface TomorrowFirstClass {
  dayOfWeek: DayOfWeek;
  entry: TimetableEntry;
}

export interface HomeWorkspaceMetrics {
  classesToday: number;
  syllabusPercent: number | null;
  syllabusUploadedCount: number;
  unreadMails: number;
  openTodos: number;
  nextExamLabel: string | null;
  nextExamSublabel: string | null;
  githubConnected: boolean;
}

export interface HomePageData {
  status: "ok" | "error";
  timezone: string | null;
  weatherLocation: {
    label: string | null;
    latitude: number | null;
    longitude: number | null;
    timezone: string | null;
  };
  classSummary: CurrentAndNextClass | null;
  tomorrowFirstClass: TomorrowFirstClass | null;
  hasAnyEntries: boolean;
  timetableMissingMigration: boolean;
  metrics: HomeWorkspaceMetrics;
}

function getNextDateString(dateStr: string, offsetDays: number): string {
  const base = Date.parse(`${dateStr}T00:00:00Z`);
  const target = new Date(base + offsetDays * 86_400_000);
  const year = target.getUTCFullYear();
  const month = String(target.getUTCMonth() + 1).padStart(2, "0");
  const day = String(target.getUTCDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function findNextUpcomingClass(
  todayDateStr: string,
  todayDow: DayOfWeek,
  entries: TimetableEntry[],
  overrides: TimetableOverride[],
  saturdayFollowDay: DayOfWeek | null,
): TomorrowFirstClass | null {
  if (entries.length === 0) return null;

  for (let offset = 1; offset <= 7; offset += 1) {
    const nextDateStr = getNextDateString(todayDateStr, offset);
    const nextDow = ((todayDow + offset) % 7) as DayOfWeek;
    const schedule = resolveDaySchedule(
      nextDateStr,
      nextDow,
      entries,
      overrides,
      saturdayFollowDay,
    );
    if (!schedule.isHoliday && schedule.entries.length > 0) {
      return {
        dayOfWeek: nextDow,
        entry: schedule.entries[0],
      };
    }
  }

  return null;
}

export const loadHomePageData = cache(async (): Promise<HomePageData> => {
  const emptyLocation = {
    label: null,
    latitude: null,
    longitude: null,
    timezone: null,
  };
  const emptyMetrics: HomeWorkspaceMetrics = {
    classesToday: 0,
    syllabusPercent: null,
    syllabusUploadedCount: 0,
    unreadMails: 0,
    openTodos: 0,
    nextExamLabel: null,
    nextExamSublabel: null,
    githubConnected: false,
  };

  const supabase = await createServerSupabaseClient();
  if (!supabase) {
    return {
      status: "error",
      timezone: null,
      weatherLocation: emptyLocation,
      classSummary: null,
      tomorrowFirstClass: null,
      hasAnyEntries: false,
      timetableMissingMigration: false,
      metrics: emptyMetrics,
    };
  }

  const [
    settingsResult,
    entriesResult,
    overridesResult,
    syllabusCoursesRes,
    subtopicsRes,
    unreadMailsRes,
    openTodosRes,
    examsRes,
    githubKeyRes,
  ] = await Promise.all([
    supabase
      .from("user_settings")
      .select(
        "weather_location_label, weather_latitude, weather_longitude, timezone, saturday_follow_day",
      )
      .maybeSingle(),
    supabase
      .from("timetable_entries")
      .select(
        "id, day_of_week, start_time, end_time, subject, course_code, room, teacher, is_lab",
      ),
    supabase
      .from("timetable_overrides")
      .select("id, override_date, override_type, label, follow_day_of_week"),
    supabase.from("syllabus_courses").select("id"),
    supabase.from("syllabus_subtopics").select("is_completed"),
    supabase
      .from("emails")
      .select("id", { count: "exact", head: true })
      .eq("is_hidden", false)
      .eq("is_read", false),
    supabase
      .from("todos")
      .select("id", { count: "exact", head: true })
      .eq("is_completed", false),
    supabase
      .from("exams")
      .select("id, title, exam_date")
      .order("exam_date", { ascending: true })
      .limit(20),
    supabase
      .from("user_api_keys")
      .select("provider")
      .eq("provider", "github")
      .maybeSingle(),
  ]);

  let settingsRow: Record<string, unknown> | null = settingsResult.error
    ? null
    : (settingsResult.data as Record<string, unknown> | null);

  if (settingsResult.error) {
    const fallbackSettings = await supabase
      .from("user_settings")
      .select(
        "weather_location_label, weather_latitude, weather_longitude, timezone",
      )
      .maybeSingle();
    if (!fallbackSettings.error) {
      settingsRow = fallbackSettings.data as Record<string, unknown> | null;
    }
  }

  const timezone = (settingsRow?.timezone as string | null | undefined) ?? null;
  const rawSat = settingsRow?.saturday_follow_day as number | null | undefined;
  const saturdayFollowDay: DayOfWeek | null =
    typeof rawSat === "number" && rawSat >= 1 && rawSat <= 5
      ? (rawSat as DayOfWeek)
      : null;

  const timetableMissingMigration = Boolean(
    entriesResult.error &&
      (entriesResult.error.code === "42P01" ||
        entriesResult.error.code === "PGRST205"),
  );

  const entries = (entriesResult.error ? [] : entriesResult.data ?? []) as TimetableEntry[];
  const overrides = (overridesResult.error ? [] : overridesResult.data ?? []) as TimetableOverride[];

  const now = new Date();
  const classSummary = timetableMissingMigration
    ? null
    : getCurrentAndNextClass(now, timezone, entries, overrides, saturdayFollowDay);

  const zoned = getZonedDateInfo(now, timezone);
  const tomorrowFirstClass = timetableMissingMigration
    ? null
    : findNextUpcomingClass(
        zoned.dateStr,
        zoned.dayOfWeek,
        entries,
        overrides,
        saturdayFollowDay,
      );

  const subtopics = subtopicsRes.error ? [] : subtopicsRes.data ?? [];
  const completedSubtopics = subtopics.filter((s) => s.is_completed).length;
  const syllabusProgress =
    subtopics.length > 0
      ? calculateProgress(completedSubtopics, subtopics.length).percent
      : null;

  const todayStr = getDateStringInTimezone(now, timezone);
  const upcomingExams = (examsRes.error ? [] : examsRes.data ?? []).filter(
    (exam) => exam.exam_date >= todayStr,
  );
  const nextExam = upcomingExams[0] ?? null;
  const nextExamCountdown = nextExam
    ? getExamCountdown(nextExam.exam_date, todayStr)
    : null;

  return {
    status: "ok",
    timezone,
    weatherLocation: {
      label:
        (settingsRow?.weather_location_label as string | null | undefined) ??
        null,
      latitude: parseCoordinateValue(settingsRow?.weather_latitude),
      longitude: parseCoordinateValue(settingsRow?.weather_longitude),
      timezone,
    },
    classSummary,
    tomorrowFirstClass,
    hasAnyEntries: entries.length > 0,
    timetableMissingMigration,
    metrics: {
      classesToday: classSummary?.schedule.isHoliday
        ? 0
        : (classSummary?.schedule.entries.length ?? 0),
      syllabusPercent: syllabusProgress,
      syllabusUploadedCount: syllabusCoursesRes.error
        ? 0
        : (syllabusCoursesRes.data?.length ?? 0),
      unreadMails: unreadMailsRes.error ? 0 : (unreadMailsRes.count ?? 0),
      openTodos: openTodosRes.error ? 0 : (openTodosRes.count ?? 0),
      nextExamLabel: nextExamCountdown
        ? nextExamCountdown.daysLeft === 0
          ? "Today"
          : `${nextExamCountdown.daysLeft}d`
        : null,
      nextExamSublabel: nextExam ? String(nextExam.title) : null,
      githubConnected: Boolean(!githubKeyRes.error && githubKeyRes.data),
    },
  };
});
