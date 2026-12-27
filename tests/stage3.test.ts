import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  calculateCourseProgress,
  calculateOverallProgress,
  calculateProgress,
  computeSyllabusDiff,
  extractTheoryCoursesFromTimetable,
  findMatchingCourse,
  formatCourseAsMarkdown,
  isChapterCompleted,
  isLabSubjectTitle,
  parseMarkdownChecklist,
} from "../src/features/syllabus/logic.ts";
import { syllabusDocumentSchema } from "../src/features/syllabus/schema.ts";
import type { SyllabusCourse } from "../src/features/syllabus/types.ts";

const existingCourse: SyllabusCourse = {
  id: "course-1",
  course_name: "Sample Course",
  course_code: "SC101",
  created_at: "2026-12-01T00:00:00Z",
  updated_at: "2026-12-01T00:00:00Z",
  chapters: [
    {
      id: "ch-1",
      course_id: "course-1",
      title: "Unit 1",
      sort_order: 0,
      subtopics: [
        {
          id: "s-1",
          chapter_id: "ch-1",
          title: "Topic Alpha",
          is_completed: true,
          completed_at: "2026-12-05T00:00:00Z",
          sort_order: 0,
        },
        {
          id: "s-2",
          chapter_id: "ch-1",
          title: "Topic Beta",
          is_completed: false,
          completed_at: null,
          sort_order: 1,
        },
        {
          id: "s-3",
          chapter_id: "ch-1",
          title: "Old Topic Gamma",
          is_completed: true,
          completed_at: "2026-12-06T00:00:00Z",
          sort_order: 2,
        },
      ],
    },
  ],
};

describe("syllabus schema", () => {
  it("validates a proper syllabus document and rejects empty chapters", () => {
    assert.equal(
      syllabusDocumentSchema.safeParse({
        course_name: "Sample Course",
        course_code: "SC101",
        chapters: [{ title: "Unit 1", subtopics: ["Intro", "Core"] }],
      }).success,
      true,
    );

    assert.equal(
      syllabusDocumentSchema.safeParse({
        course_name: "Empty Course",
        chapters: [],
      }).success,
      false,
    );
  });
});

describe("theory course filtering from timetable", () => {
  it("excludes is_lab entries and titles ending with lab/labs/practical/practicals", () => {
    assert.equal(isLabSubjectTitle("Networks Lab"), true);
    assert.equal(isLabSubjectTitle("Physics Labs"), true);
    assert.equal(isLabSubjectTitle("Chemistry Practical"), true);
    assert.equal(isLabSubjectTitle("Biology Practicals"), true);
    assert.equal(isLabSubjectTitle("Database Systems"), false);

    const theory = extractTheoryCoursesFromTimetable([
      { subject: "Database Systems", course_code: "CS201", is_lab: false },
      { subject: "Database Systems", course_code: "cs201", is_lab: false },
      { subject: "Database Systems Lab", course_code: "CS201L", is_lab: false },
      { subject: "Networks", course_code: "CS202", is_lab: false },
      { subject: "Networks", course_code: "CS202", is_lab: true },
      { subject: "Electronics Practical", course_code: "EC105", is_lab: false },
    ]);

    assert.equal(theory.length, 2);
    assert.deepEqual(
      theory.map((item) => item.course_name),
      ["Database Systems", "Networks"],
    );
  });
});

describe("syllabus progress, chapter completion & markdown helpers", () => {
  it("calculates percentages safely and detects chapter completion", () => {
    assert.deepEqual(calculateProgress(0, 0), {
      completed: 0,
      total: 0,
      percent: 0,
    });
    assert.deepEqual(calculateCourseProgress(existingCourse), {
      completed: 2,
      total: 3,
      percent: 67,
    });
    assert.deepEqual(calculateOverallProgress([existingCourse]), {
      completed: 2,
      total: 3,
      percent: 67,
    });
    assert.equal(isChapterCompleted(existingCourse.chapters[0]), false);
    assert.equal(
      isChapterCompleted({
        ...existingCourse.chapters[0],
        subtopics: existingCourse.chapters[0].subtopics.map((sub) => ({
          ...sub,
          is_completed: true,
        })),
      }),
      true,
    );
  });

  it("parses pasted markdown checklists locally and exports back to markdown", () => {
    const parsed = parseMarkdownChecklist(
      "## Unit 1\n- [ ] Intro\n- [x] Core\n\n## Unit 2\n- [ ] Advanced",
      "Algorithms",
      "CS301",
    );
    assert.ok(parsed);
    assert.equal(parsed.course_name, "Algorithms");
    assert.equal(parsed.chapters.length, 2);
    assert.deepEqual(parsed.chapters[0]?.subtopics, ["Intro", "Core"]);

    const md = formatCourseAsMarkdown(existingCourse);
    assert.match(md, /# Sample Course \(SC101\)/);
    assert.match(md, /- \[x\] Topic Alpha/);
    assert.match(md, /- \[ \] Topic Beta/);
  });
});

describe("syllabus re-upload diff & matching", () => {
  it("matches courses by normalized code or name without duplicating", () => {
    assert.equal(
      findMatchingCourse(
        { course_name: "Renamed Course", course_code: " sc101 " },
        [existingCourse],
      )?.id,
      "course-1",
    );
    assert.equal(
      findMatchingCourse(
        { course_name: "sample course", course_code: null },
        [existingCourse],
      )?.id,
      "course-1",
    );
    assert.equal(
      findMatchingCourse(
        { course_name: "Brand New Course", course_code: "BN999" },
        [existingCourse],
      ),
      null,
    );
  });

  it("keeps ticks on matching subtopics and lists removed items before saving", () => {
    const diff = computeSyllabusDiff(
      {
        course_name: "Sample Course",
        course_code: "SC101",
        chapters: [
          {
            title: "Unit 1 (Revised)",
            subtopics: ["topic alpha", "Topic Beta", "New Topic Delta"],
          },
        ],
      },
      [existingCourse],
    );

    assert.equal(diff.matchedCourseId, "course-1");
    assert.equal(diff.keptCompletedCount, 1);
    assert.deepEqual(diff.addedSubtopics, ["New Topic Delta"]);
    assert.deepEqual(diff.removedSubtopics, [
      {
        chapterTitle: "Unit 1",
        subtopicTitle: "Old Topic Gamma",
        wasCompleted: true,
      },
    ]);
  });
});
