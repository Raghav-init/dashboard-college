import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  getExamCountdown,
  sortExamsSoonestFirst,
} from "../src/features/exams/logic.ts";
import { examInputSchema } from "../src/features/exams/schema.ts";
import {
  buildUpcomingDeadlines,
  getDueLabel,
  sortTodos,
} from "../src/features/todo/logic.ts";
import { todoInputSchema } from "../src/features/todo/schema.ts";

describe("todo schemas & sorting", () => {
  it("validates task input and rejects bad dates", () => {
    assert.equal(
      todoInputSchema.safeParse({
        title: "Submit report",
        due_date: "2027-01-05",
        priority: "high",
      }).success,
      true,
    );
    assert.equal(
      todoInputSchema.safeParse({
        title: "Bad date",
        due_date: "tomorrow",
      }).success,
      false,
    );
  });

  it("computes due labels and sorts incomplete tasks before completed", () => {
    assert.equal(getDueLabel("2026-12-27", "2026-12-28").label, "Overdue by 1 day");
    assert.equal(getDueLabel("2026-12-28", "2026-12-28").label, "Due today");
    assert.equal(getDueLabel("2026-12-29", "2026-12-28").label, "Due tomorrow");

    const sorted = sortTodos([
      {
        id: "t1",
        title: "Done task",
        notes: null,
        due_date: "2026-12-28",
        priority: "high",
        is_completed: true,
        completed_at: "2026-12-28T00:00:00Z",
        created_at: "2026-12-20T00:00:00Z",
      },
      {
        id: "t2",
        title: "Open later",
        notes: null,
        due_date: "2027-01-10",
        priority: "low",
        is_completed: false,
        completed_at: null,
        created_at: "2026-12-20T00:00:00Z",
      },
      {
        id: "t3",
        title: "Open sooner",
        notes: null,
        due_date: "2026-12-30",
        priority: "medium",
        is_completed: false,
        completed_at: null,
        created_at: "2026-12-20T00:00:00Z",
      },
    ]);

    assert.deepEqual(
      sorted.map((t) => t.id),
      ["t3", "t2", "t1"],
    );
  });

  it("merges tasks, mail deadlines, and exams in chronological order", () => {
    const merged = buildUpcomingDeadlines({
      todayStr: "2026-12-28",
      todos: [
        { id: "1", title: "Task A", due_date: "2027-01-03", is_completed: false },
      ],
      mailDeadlines: [
        { id: "2", subject: "Mail Form", deadline_date: "2026-12-30" },
      ],
      exams: [{ id: "3", title: "Midterm", exam_date: "2027-01-10" }],
      limit: 5,
    });

    assert.deepEqual(
      merged.map((item) => item.kind),
      ["mail", "task", "exam"],
    );
  });
});

describe("exam schema & countdowns", () => {
  it("validates exam inputs", () => {
    assert.equal(
      examInputSchema.safeParse({
        title: "Final Exam",
        exam_date: "2027-01-20",
        exam_time: "09:30",
        room: "Hall B",
        syllabus_course_id: null,
      }).success,
      true,
    );
    assert.equal(
      examInputSchema.safeParse({
        title: "Invalid Course ID",
        exam_date: "2027-01-20",
        syllabus_course_id: "not-a-uuid",
      }).success,
      false,
    );
  });

  it("computes accurate countdowns and keeps passed exams at the bottom", () => {
    assert.equal(getExamCountdown("2026-12-28", "2026-12-28").label, "Today");
    assert.equal(getExamCountdown("2026-12-29", "2026-12-28").label, "1 day left");
    assert.equal(getExamCountdown("2027-01-04", "2026-12-28").label, "7 days left");
    assert.equal(getExamCountdown("2026-12-20", "2026-12-28").label, "Passed");

    const sorted = sortExamsSoonestFirst(
      [
        {
          id: "e1",
          title: "Old Exam",
          exam_date: "2026-12-20",
          exam_time: null,
          room: null,
          syllabus_course_id: null,
          covered_chapter_ids: [],
          created_at: "2026-12-01T00:00:00Z",
        },
        {
          id: "e2",
          title: "Later Exam",
          exam_date: "2027-01-15",
          exam_time: null,
          room: null,
          syllabus_course_id: null,
          covered_chapter_ids: [],
          created_at: "2026-12-01T00:00:00Z",
        },
        {
          id: "e3",
          title: "Soon Exam",
          exam_date: "2027-01-02",
          exam_time: null,
          room: null,
          syllabus_course_id: null,
          covered_chapter_ids: [],
          created_at: "2026-12-01T00:00:00Z",
        },
      ],
      "2026-12-28",
    );

    assert.deepEqual(
      sorted.map((e) => e.id),
      ["e3", "e2", "e1"],
    );
  });
});
