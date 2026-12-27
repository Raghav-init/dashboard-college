import type {
  CurrentAndNextClass,
  DayOfWeek,
  ResolvedDaySchedule,
  TimetableEntry,
  TimetableOverride,
} from "./types.ts";

export const DAY_NAMES: Record<DayOfWeek, string> = {
  0: "Sunday",
  1: "Monday",
  2: "Tuesday",
  3: "Wednesday",
  4: "Thursday",
  5: "Friday",
  6: "Saturday",
};

export const WEEKDAY_ORDER: DayOfWeek[] = [1, 2, 3, 4, 5, 6, 0];

export function timeToMinutes(timeStr: string): number {
  const [hoursStr = "0", minsStr = "0"] = timeStr.slice(0, 5).split(":");
  const hours = Number(hoursStr);
  const mins = Number(minsStr);
  return hours * 60 + mins;
}

export function formatTimeShort(timeStr: string): string {
  const total = timeToMinutes(timeStr);
  const hours24 = Math.floor(total / 60);
  const mins = total % 60;
  const period = hours24 >= 12 ? "PM" : "AM";
  const hours12 = hours24 % 12 === 0 ? 12 : hours24 % 12;
  return `${hours12}:${String(mins).padStart(2, "0")} ${period}`;
}

export function formatTimeRange(start: string, end: string): string {
  return `${formatTimeShort(start)} – ${formatTimeShort(end)}`;
}

export function getDurationMinutes(start: string, end: string): number {
  return Math.max(0, timeToMinutes(end) - timeToMinutes(start));
}

export function resolveTimezone(preferred?: string | null): string {
  const candidate = preferred?.trim();
  if (!candidate) {
    return "UTC";
  }

  try {
    new Intl.DateTimeFormat("en-US", { timeZone: candidate }).format(new Date());
    return candidate;
  } catch {
    return "UTC";
  }
}

export interface ZonedDateInfo {
  dateStr: string;
  dayOfWeek: DayOfWeek;
  nowMinutes: number;
  timezoneUsed: string;
}

const WEEKDAY_INDEX: Record<string, DayOfWeek> = {
  Sun: 0,
  Mon: 1,
  Tue: 2,
  Wed: 3,
  Thu: 4,
  Fri: 5,
  Sat: 6,
};

export function getZonedDateInfo(
  now: Date,
  preferredTimezone?: string | null,
): ZonedDateInfo {
  const timezoneUsed = resolveTimezone(preferredTimezone);
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: timezoneUsed,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    weekday: "short",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).formatToParts(now);

  const map = new Map<string, string>();
  for (const part of parts) {
    map.set(part.type, part.value);
  }

  const year = map.get("year") ?? "1970";
  const month = map.get("month") ?? "01";
  const day = map.get("day") ?? "01";
  const weekdayShort = map.get("weekday") ?? "Mon";
  const rawHour = Number(map.get("hour") ?? "0");
  const hour = rawHour === 24 ? 0 : rawHour;
  const minute = Number(map.get("minute") ?? "0");

  return {
    dateStr: `${year}-${month}-${day}`,
    dayOfWeek: WEEKDAY_INDEX[weekdayShort] ?? 1,
    nowMinutes: hour * 60 + minute,
    timezoneUsed,
  };
}

export function resolveDaySchedule(
  dateStr: string,
  baseDayOfWeek: DayOfWeek,
  entries: TimetableEntry[],
  overrides: TimetableOverride[],
  saturdayFollowDay: DayOfWeek | null = null,
): ResolvedDaySchedule {
  const override = overrides.find((item) => item.override_date === dateStr);

  if (override?.override_type === "holiday") {
    return {
      dateStr,
      effectiveDayOfWeek: baseDayOfWeek,
      isHoliday: true,
      holidayLabel: override.label?.trim() || "Holiday",
      followWeekdayLabel: null,
      entries: [],
    };
  }

  let effectiveDayOfWeek: DayOfWeek = baseDayOfWeek;
  let followWeekdayLabel: string | null = null;

  if (
    override?.override_type === "follow_weekday" &&
    override.follow_day_of_week !== null
  ) {
    effectiveDayOfWeek = override.follow_day_of_week;
    followWeekdayLabel =
      override.label?.trim() ||
      `Following ${DAY_NAMES[override.follow_day_of_week]} schedule`;
  } else if (baseDayOfWeek === 6 && saturdayFollowDay !== null) {
    effectiveDayOfWeek = saturdayFollowDay;
    followWeekdayLabel = `Saturday follows ${DAY_NAMES[saturdayFollowDay]} schedule`;
  }

  const dayEntries = entries
    .filter((entry) => entry.day_of_week === effectiveDayOfWeek)
    .toSorted((a, b) => timeToMinutes(a.start_time) - timeToMinutes(b.start_time));

  return {
    dateStr,
    effectiveDayOfWeek,
    isHoliday: false,
    holidayLabel: null,
    followWeekdayLabel,
    entries: dayEntries,
  };
}

export function getCurrentAndNextClass(
  now: Date,
  preferredTimezone: string | null,
  entries: TimetableEntry[],
  overrides: TimetableOverride[],
  saturdayFollowDay: DayOfWeek | null = null,
): CurrentAndNextClass {
  const zoned = getZonedDateInfo(now, preferredTimezone);
  const schedule = resolveDaySchedule(
    zoned.dateStr,
    zoned.dayOfWeek,
    entries,
    overrides,
    saturdayFollowDay,
  );

  if (schedule.isHoliday || schedule.entries.length === 0) {
    return {
      schedule,
      current: null,
      next: null,
      nowMinutes: zoned.nowMinutes,
      timezoneUsed: zoned.timezoneUsed,
    };
  }

  let current: TimetableEntry | null = null;
  let next: TimetableEntry | null = null;

  for (const entry of schedule.entries) {
    const start = timeToMinutes(entry.start_time);
    const end = timeToMinutes(entry.end_time);

    if (zoned.nowMinutes >= start && zoned.nowMinutes < end) {
      current = entry;
    } else if (start > zoned.nowMinutes && next === null) {
      next = entry;
    }
  }

  return {
    schedule,
    current,
    next,
    nowMinutes: zoned.nowMinutes,
    timezoneUsed: zoned.timezoneUsed,
  };
}
