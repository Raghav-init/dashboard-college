import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  getCurrentAndNextClass,
  resolveDaySchedule,
  timeToMinutes,
} from "../src/features/timetable/logic.ts";
import {
  timetableEntryInputSchema,
  timetableOverrideInputSchema,
} from "../src/features/timetable/schema.ts";
import type {
  TimetableEntry,
  TimetableOverride,
} from "../src/features/timetable/types.ts";
import {
  analyzeOpenMeteoWeather,
  getWeatherConditionLabel,
} from "../src/features/weather/logic.ts";

const sampleEntries: TimetableEntry[] = [
  {
    id: "e1",
    day_of_week: 1,
    start_time: "09:00:00",
    end_time: "10:00:00",
    subject: "Course A",
    course_code: "C101",
    room: "101",
    teacher: "Instructor A",
    is_lab: false,
  },
  {
    id: "e2",
    day_of_week: 1,
    start_time: "10:30:00",
    end_time: "12:30:00",
    subject: "Course A Lab",
    course_code: "C101L",
    room: "Lab 1",
    teacher: "Instructor B",
    is_lab: true,
  },
  {
    id: "e3",
    day_of_week: 2,
    start_time: "14:00:00",
    end_time: "15:00:00",
    subject: "Course B",
    course_code: "C202",
    room: "202",
    teacher: null,
    is_lab: false,
  },
];

describe("timetable schemas", () => {
  it("accepts valid entry and rejects end time before start time", () => {
    const valid = timetableEntryInputSchema.safeParse({
      day_of_week: 1,
      start_time: "09:00",
      end_time: "10:30",
      subject: "Sample Subject",
      course_code: "S101",
      room: "R1",
      teacher: "Teacher",
      is_lab: true,
    });
    assert.equal(valid.success, true);

    const invalid = timetableEntryInputSchema.safeParse({
      day_of_week: 1,
      start_time: "11:00",
      end_time: "10:00",
      subject: "Bad Time",
      is_lab: false,
    });
    assert.equal(invalid.success, false);
  });

  it("validates holiday vs follow_weekday overrides", () => {
    assert.equal(
      timetableOverrideInputSchema.safeParse({
        override_date: "2026-12-28",
        override_type: "holiday",
        label: "Break",
        follow_day_of_week: "",
      }).success,
      true,
    );
    assert.equal(
      timetableOverrideInputSchema.safeParse({
        override_date: "2026-12-26",
        override_type: "follow_weekday",
        follow_day_of_week: "2",
      }).success,
      true,
    );
    assert.equal(
      timetableOverrideInputSchema.safeParse({
        override_date: "2026-12-26",
        override_type: "follow_weekday",
        follow_day_of_week: "",
      }).success,
      false,
    );
  });
});

describe("timetable schedule & current/next class logic", () => {
  it("handles normal day, holiday, and Saturday following weekday", () => {
    assert.equal(timeToMinutes("09:30:00"), 570);

    const normal = resolveDaySchedule("2026-12-28", 1, sampleEntries, []);
    assert.equal(normal.entries.length, 2);
    assert.equal(normal.isHoliday, false);

    const overrides: TimetableOverride[] = [
      {
        id: "o1",
        override_date: "2026-12-28",
        override_type: "holiday",
        label: "College Holiday",
        follow_day_of_week: null,
      },
      {
        id: "o2",
        override_date: "2026-12-26",
        override_type: "follow_weekday",
        label: null,
        follow_day_of_week: 2,
      },
    ];

    const holiday = resolveDaySchedule("2026-12-28", 1, sampleEntries, overrides);
    assert.equal(holiday.isHoliday, true);
    assert.equal(holiday.entries.length, 0);

    const saturdayRepeat = resolveDaySchedule(
      "2026-12-26",
      6,
      sampleEntries,
      [],
      1,
    );
    assert.equal(saturdayRepeat.effectiveDayOfWeek, 1);
    assert.equal(saturdayRepeat.entries.length, 2);
    assert.match(saturdayRepeat.followWeekdayLabel ?? "", /Monday/);
  });

  it("detects current and next class accurately in the user's timezone", () => {
    // 2026-12-28 is Monday. 04:00 UTC = 09:30 Asia/Kolkata (during Course A 09:00-10:00)
    const duringFirst = getCurrentAndNextClass(
      new Date("2026-12-28T04:00:00.000Z"),
      "Asia/Kolkata",
      sampleEntries,
      [],
    );
    assert.equal(duringFirst.current?.subject, "Course A");
    assert.equal(duringFirst.next?.subject, "Course A Lab");

    // 08:00 UTC = 13:30 Asia/Kolkata (after all Monday classes)
    const afterAll = getCurrentAndNextClass(
      new Date("2026-12-28T08:00:00.000Z"),
      "Asia/Kolkata",
      sampleEntries,
      [],
    );
    assert.equal(afterAll.current, null);
    assert.equal(afterAll.next, null);
  });
});

describe("weather analysis", () => {
  it("flags rain warning when probability is high or raining now", () => {
    const rainSoon = analyzeOpenMeteoWeather(
      {
        current: { temperature_2m: 26.4, precipitation: 0, weather_code: 2 },
        hourly: { precipitation_probability: [10, 20, 65, 30, 10, 0] },
      },
      "Test City",
    );
    assert.ok(rainSoon);
    assert.equal(rainSoon.conditionLabel, "Partly cloudy");
    assert.match(rainSoon.rainWarning ?? "", /65%/);

    const clear = analyzeOpenMeteoWeather(
      {
        current: { temperature_2m: 24, precipitation: 0, weather_code: 0 },
        hourly: { precipitation_probability: [0, 5, 10, 0, 0, 0] },
      },
      "Test City",
    );
    assert.ok(clear);
    assert.equal(clear.rainWarning, null);
    assert.equal(getWeatherConditionLabel(95), "Thunderstorm");
  });
});
