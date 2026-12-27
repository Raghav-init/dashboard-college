import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { groupDeadlinesBySource } from "../src/features/deadlines/logic.ts";
import {
  API_KEY_PROVIDERS,
  API_KEY_PROVIDER_META,
} from "../src/features/settings/types.ts";
import {
  buildOpenMeteoForecastUrl,
  parseCoordinateValue,
} from "../src/features/weather/logic.ts";

describe("weather location helpers", () => {
  it("parses numeric and string coordinates safely while rejecting blanks", () => {
    assert.equal(parseCoordinateValue(28.6139), 28.6139);
    assert.equal(parseCoordinateValue("77.2090"), 77.209);
    assert.equal(parseCoordinateValue("   "), null);
    assert.equal(parseCoordinateValue(null), null);
    assert.equal(parseCoordinateValue(undefined), null);
    assert.equal(parseCoordinateValue(Number.NaN), null);
    assert.equal(parseCoordinateValue("abc"), null);
  });

  it("builds a valid Open-Meteo forecast URL when coordinates exist", () => {
    assert.equal(
      buildOpenMeteoForecastUrl({
        label: "Test City",
        latitude: null,
        longitude: 77.2,
        timezone: "UTC",
      }),
      null,
    );

    const url = buildOpenMeteoForecastUrl({
      label: "Test City",
      latitude: 12.97,
      longitude: 77.59,
      timezone: "Asia/Kolkata",
    });
    assert.ok(url);
    assert.match(url, /^https:\/\/api\.open-meteo\.com\/v1\/forecast\?/);
    assert.match(url, /latitude=12\.97/);
    assert.match(url, /longitude=77\.59/);
    assert.match(url, /timezone=Asia%2FKolkata/);
  });
});

describe("segregated deadlines grouping", () => {
  it("groups todos, exams, and multi-tab mail deadlines separately", () => {
    const courseProgress = new Map<string, { name: string; percent: number }>([
      ["course-1", { name: "CS101 — Algorithms", percent: 60 }],
    ]);

    const grouped = groupDeadlinesBySource({
      todayStr: "2026-12-28",
      todos: [
        {
          id: "t1",
          title: "Lab record",
          notes: null,
          due_date: "2026-12-30",
          priority: "high",
          is_completed: false,
        },
        {
          id: "t2",
          title: "Completed task",
          notes: null,
          due_date: "2026-12-29",
          priority: "low",
          is_completed: true,
        },
        {
          id: "t3",
          title: "Undated task",
          notes: null,
          due_date: null,
          priority: "low",
          is_completed: false,
        },
      ],
      exams: [
        {
          id: "e1",
          title: "Midterm",
          exam_date: "2027-01-05",
          exam_time: "09:30",
          room: "A-101",
          syllabus_course_id: "course-1",
        },
        {
          id: "e2",
          title: "Passed exam",
          exam_date: "2026-12-20",
          exam_time: null,
          room: null,
          syllabus_course_id: null,
        },
      ],
      mails: [
        {
          id: "m1",
          subject: "Club Hackathon Registration",
          summary: "Register before deadline",
          deadline_date: "2026-12-31",
          gmail_url: "https://mail.google.com/mail/u/0/#all/abc",
          course_code: null,
          category: "Hackathons",
          categories: ["Club Events", "Hackathons"],
        },
        {
          id: "m2",
          subject: "Expired Form",
          summary: null,
          deadline_date: "2026-12-25",
          gmail_url: null,
          course_code: null,
          category: "Academic",
          categories: ["Academic"],
        },
        {
          id: "m3",
          subject: "Assignment 2",
          summary: "Upload PDF",
          deadline_date: "2026-12-29",
          gmail_url: null,
          course_code: "CS101",
          category: "Subjects",
          categories: ["Subjects"],
        },
      ],
      courseProgressMap: courseProgress,
    });

    assert.deepEqual(
      grouped.todos.map((item) => item.id),
      ["t1"],
    );
    assert.deepEqual(
      grouped.exams.map((item) => ({
        id: item.id,
        courseName: item.courseName,
        syllabusPercent: item.syllabusPercent,
      })),
      [
        {
          id: "e1",
          courseName: "CS101 — Algorithms",
          syllabusPercent: 60,
        },
      ],
    );
    assert.deepEqual(
      grouped.mailGroups.map((group) => ({
        category: group.category,
        ids: group.items.map((item) => item.id),
      })),
      [
        { category: "Subjects", ids: ["m3"] },
        { category: "Club Events", ids: ["m1"] },
        { category: "Hackathons", ids: ["m1"] },
      ],
    );
  });
});

describe("API key provider links", () => {
  it("provides HTTPS key management URLs for every supported provider", () => {
    for (const provider of API_KEY_PROVIDERS) {
      const meta = API_KEY_PROVIDER_META[provider];
      assert.match(meta.keyUrl, /^https:\/\//);
      assert.ok(meta.keyUrlLabel.length > 0);
      assert.ok(meta.keyTip.length > 0);
    }
  });
});
