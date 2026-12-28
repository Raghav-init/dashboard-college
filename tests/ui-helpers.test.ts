import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { calculateScopedExamProgress } from "../src/features/exams/logic.ts";
import {
  extractGmailAccountIndex,
  getSafeGmailUrl,
} from "../src/features/mails/privacy.ts";
import {
  getClassProgress,
  getCourseStripeClass,
} from "../src/features/timetable/colors.ts";

describe("UI helpers: course colors & live class progress", () => {
  it("assigns deterministic stripe classes without hardcoding subjects", () => {
    const first = getCourseStripeClass("CS101");
    const second = getCourseStripeClass("cs101 ");
    assert.equal(first, second);
    assert.match(first, /border-l-/);
    assert.match(getCourseStripeClass(""), /border-l-/);
  });

  it("computes accurate class elapsed and remaining minutes", () => {
    const mid = getClassProgress("09:00", "10:00", 9 * 60 + 15);
    assert.deepEqual(mid, {
      elapsedMinutes: 15,
      totalMinutes: 60,
      remainingMinutes: 45,
      percent: 25,
    });

    const before = getClassProgress("09:00", "10:00", 8 * 60 + 30);
    assert.equal(before?.percent, 0);
    assert.equal(before?.remainingMinutes, 90);

    const after = getClassProgress("09:00", "10:00", 10 * 60 + 15);
    assert.equal(after?.percent, 100);
    assert.equal(after?.remainingMinutes, 0);

    assert.equal(getClassProgress("10:00", "09:00", 9 * 60 + 30), null);
  });
});

describe("Gmail multi-account URL rewriting", () => {
  it("extracts /u/N/ account index from user instructions and rewrites links safely", () => {
    assert.equal(
      extractGmailAccountIndex(
        "My college mail is https://mail.google.com/mail/u/2/#inbox please use it",
      ),
      "2",
    );
    assert.equal(extractGmailAccountIndex("No link here"), null);

    assert.equal(
      getSafeGmailUrl("https://mail.google.com/mail/u/0/#all/abc123", "2"),
      "https://mail.google.com/mail/u/2/#all/abc123",
    );
    assert.equal(
      getSafeGmailUrl(
        "https://mail.google.com/mail/?authuser=student%40college.edu#all/abc123",
        "2",
      ),
      "https://mail.google.com/mail/?authuser=student%40college.edu#all/abc123",
    );
    assert.equal(getSafeGmailUrl("https://evil.example.com/u/0/", "2"), null);
  });
});

describe("Exam chapter-scoped syllabus progress", () => {
  it("computes progress strictly for selected chapters and falls back to full course", () => {
    const course = {
      id: "c1",
      course_name: "Operating Systems",
      course_code: "CS201",
      completed: 6,
      total: 12,
      percent: 50,
      chapters: [
        { id: "ch1", title: "Unit 1", completed: 4, total: 4 },
        { id: "ch2", title: "Unit 2", completed: 2, total: 4 },
        { id: "ch3", title: "Unit 3", completed: 0, total: 4 },
      ],
    };

    const scoped = calculateScopedExamProgress(course, ["ch1", "ch2"]);
    assert.equal(scoped.isScoped, true);
    assert.equal(scoped.completed, 6);
    assert.equal(scoped.total, 8);
    assert.equal(scoped.percent, 75);
    assert.deepEqual(scoped.coveredTitles, ["Unit 1", "Unit 2"]);

    const full = calculateScopedExamProgress(course, []);
    assert.equal(full.isScoped, false);
    assert.equal(full.percent, 50);
  });
});
