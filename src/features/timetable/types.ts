export type DayOfWeek = 0 | 1 | 2 | 3 | 4 | 5 | 6;
export type OverrideType = "holiday" | "follow_weekday";

export interface TimetableEntry {
  id: string;
  day_of_week: DayOfWeek;
  start_time: string;
  end_time: string;
  subject: string;
  course_code: string | null;
  room: string | null;
  teacher: string | null;
  is_lab: boolean;
}

export interface TimetableOverride {
  id: string;
  override_date: string;
  override_type: OverrideType;
  label: string | null;
  follow_day_of_week: DayOfWeek | null;
}

export interface TimetablePageData {
  status: "ok" | "error";
  errorTitle?: string;
  errorMessage?: string;
  entries: TimetableEntry[];
  overrides: TimetableOverride[];
  timezone: string | null;
  saturdayFollowDay: DayOfWeek | null;
  hasGeminiKey: boolean;
  hasGroqKey: boolean;
}

export interface ResolvedDaySchedule {
  dateStr: string;
  effectiveDayOfWeek: DayOfWeek;
  isHoliday: boolean;
  holidayLabel: string | null;
  followWeekdayLabel: string | null;
  entries: TimetableEntry[];
}

export interface CurrentAndNextClass {
  schedule: ResolvedDaySchedule;
  current: TimetableEntry | null;
  next: TimetableEntry | null;
  nowMinutes: number;
  timezoneUsed: string;
}
