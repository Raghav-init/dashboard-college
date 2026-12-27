import { cache } from "react";
import { getCurrentAndNextClass } from "@/features/timetable/logic";
import type {
  CurrentAndNextClass,
  DayOfWeek,
  TimetableEntry,
  TimetableOverride,
  TimetablePageData,
} from "@/features/timetable/types";
import { parseCoordinateValue } from "@/features/weather/logic";
import { createServerSupabaseClient } from "@/lib/supabase/server";

export const loadTimetableData = cache(async (): Promise<TimetablePageData> => {
  const supabase = await createServerSupabaseClient();
  if (!supabase) {
    return {
      status: "error",
      errorTitle: "Supabase is not configured",
      errorMessage:
        "Add NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY to your environment variables.",
      entries: [],
      overrides: [],
      timezone: null,
      saturdayFollowDay: null,
      hasGeminiKey: false,
      hasGroqKey: false,
    };
  }

  const [entriesResult, overridesResult, settingsResult, keysResult] =
    await Promise.all([
      supabase
        .from("timetable_entries")
        .select(
          "id, day_of_week, start_time, end_time, subject, course_code, room, teacher, is_lab",
        )
        .order("day_of_week", { ascending: true })
        .order("start_time", { ascending: true }),
      supabase
        .from("timetable_overrides")
        .select(
          "id, override_date, override_type, label, follow_day_of_week",
        )
        .order("override_date", { ascending: false })
        .limit(60),
      supabase
        .from("user_settings")
        .select("timezone, saturday_follow_day")
        .maybeSingle(),
      supabase
        .from("user_api_keys")
        .select("provider")
        .in("provider", ["gemini", "groq"]),
    ]);

  const firstError =
    entriesResult.error ?? overridesResult.error;

  if (firstError) {
    const isPermissionDenied = firstError.code === "42501";
    const isMissingTable =
      firstError.code === "42P01" || firstError.code === "PGRST205";

    return {
      status: "error",
      errorTitle: isPermissionDenied
        ? "Database permission denied"
        : isMissingTable
          ? "Timetable tables are missing"
          : "Could not load timetable",
      errorMessage: isPermissionDenied
        ? "Run supabase/migrations/0004_grant_table_privileges.sql in your Supabase SQL Editor, then refresh this page."
        : isMissingTable
          ? "Run supabase/migrations/0003_stage2_timetable.sql in your Supabase SQL Editor, then refresh this page."
          : "The database query for your timetable failed. Check your Supabase connection and try again.",
      entries: [],
      overrides: [],
      timezone: null,
      saturdayFollowDay: null,
      hasGeminiKey: false,
      hasGroqKey: false,
    };
  }

  const providers = new Set((keysResult.data ?? []).map((row) => row.provider));
  const rawSat = settingsResult.error
    ? null
    : (settingsResult.data?.saturday_follow_day as number | null | undefined);
  const saturdayFollowDay: DayOfWeek | null =
    typeof rawSat === "number" && rawSat >= 1 && rawSat <= 5
      ? (rawSat as DayOfWeek)
      : null;

  return {
    status: "ok",
    entries: (entriesResult.data ?? []) as TimetableEntry[],
    overrides: (overridesResult.data ?? []) as TimetableOverride[],
    timezone: settingsResult.error
      ? null
      : ((settingsResult.data?.timezone as string | null | undefined) ?? null),
    saturdayFollowDay,
    hasGeminiKey: providers.has("gemini"),
    hasGroqKey: providers.has("groq"),
  };
});

export interface HomeOverviewData {
  status: "ok" | "error";
  timezone: string | null;
  weatherLocation: {
    label: string | null;
    latitude: number | null;
    longitude: number | null;
    timezone: string | null;
  };
  classSummary: CurrentAndNextClass | null;
  hasAnyEntries: boolean;
  timetableMissingMigration: boolean;
}

export const loadHomeOverviewData = cache(
  async (): Promise<HomeOverviewData> => {
    const emptyLocation = {
      label: null,
      latitude: null,
      longitude: null,
      timezone: null,
    };

    const supabase = await createServerSupabaseClient();
    if (!supabase) {
      return {
        status: "error",
        timezone: null,
        weatherLocation: emptyLocation,
        classSummary: null,
        hasAnyEntries: false,
        timetableMissingMigration: false,
      };
    }

    const [settingsResult, entriesResult, overridesResult] = await Promise.all([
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
        .select(
          "id, override_date, override_type, label, follow_day_of_week",
        ),
    ]);

    let settingsRow: Record<string, unknown> | null = settingsResult.error
      ? null
      : (settingsResult.data as Record<string, unknown> | null);

    // If an older DB is missing saturday_follow_day, still load weather & timezone.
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

    const timezone =
      (settingsRow?.timezone as string | null | undefined) ?? null;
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
      classSummary: timetableMissingMigration
        ? null
        : getCurrentAndNextClass(
            new Date(),
            timezone,
            entries,
            overrides,
            saturdayFollowDay,
          ),
      hasAnyEntries: entries.length > 0,
      timetableMissingMigration,
    };
  },
);
