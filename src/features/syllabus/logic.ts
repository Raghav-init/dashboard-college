import type { SyllabusDocumentInput } from "./schema.ts";
import type {
  SyllabusChapter,
  SyllabusCourse,
  SyllabusDiff,
  SyllabusProgress,
  TheoryCourseRef,
} from "./types.ts";

const LAB_TITLE_REGEX = /\b(labs?|practicals?)\s*$/i;

export function normalizeTextKey(value: string): string {
  return value.trim().toLowerCase().replace(/\s+/g, " ");
}

export function isLabSubjectTitle(subject: string): boolean {
  return LAB_TITLE_REGEX.test(subject.trim());
}

/**
 * Extracts unique theory-only courses from a user's timetable entries.
 * Excludes entries marked is_lab=true AND subjects ending with Lab/Labs/Practical/Practicals.
 * Deduplicates by normalized course_code (when present) or normalized subject name.
 */
export function extractTheoryCoursesFromTimetable(
  entries: Array<{
    subject: string;
    course_code: string | null;
    is_lab: boolean;
  }>,
): TheoryCourseRef[] {
  const seen = new Map<string, TheoryCourseRef>();

  for (const entry of entries) {
    if (entry.is_lab) continue;
    const cleanName = entry.subject.trim();
    if (!cleanName || isLabSubjectTitle(cleanName)) continue;

    const cleanCode = entry.course_code?.trim() || null;
    const key = cleanCode
      ? `code:${normalizeTextKey(cleanCode)}`
      : `name:${normalizeTextKey(cleanName)}`;

    if (!seen.has(key)) {
      seen.set(key, {
        key,
        course_name: cleanName,
        course_code: cleanCode,
      });
    }
  }

  return Array.from(seen.values()).toSorted((a, b) =>
    a.course_name.localeCompare(b.course_name),
  );
}

export function isChapterCompleted(chapter: SyllabusChapter): boolean {
  return (
    chapter.subtopics.length > 0 &&
    chapter.subtopics.every((item) => item.is_completed)
  );
}

export function calculateProgress(
  completed: number,
  total: number,
): SyllabusProgress {
  if (total <= 0) {
    return { completed: 0, total: 0, percent: 0 };
  }
  const safeCompleted = Math.max(0, Math.min(completed, total));
  return {
    completed: safeCompleted,
    total,
    percent: Math.round((safeCompleted / total) * 100),
  };
}

export function calculateCourseProgress(
  course: SyllabusCourse,
): SyllabusProgress {
  let completed = 0;
  let total = 0;
  for (const chapter of course.chapters) {
    for (const subtopic of chapter.subtopics) {
      total += 1;
      if (subtopic.is_completed) completed += 1;
    }
  }
  return calculateProgress(completed, total);
}

export function calculateOverallProgress(
  courses: SyllabusCourse[],
): SyllabusProgress {
  let completed = 0;
  let total = 0;
  for (const course of courses) {
    for (const chapter of course.chapters) {
      for (const subtopic of chapter.subtopics) {
        total += 1;
        if (subtopic.is_completed) completed += 1;
      }
    }
  }
  return calculateProgress(completed, total);
}

export function findMatchingCourse(
  incoming: Pick<SyllabusDocumentInput, "course_name" | "course_code">,
  existingCourses: SyllabusCourse[],
): SyllabusCourse | null {
  const incomingCode = incoming.course_code
    ? normalizeTextKey(incoming.course_code)
    : "";
  const incomingName = normalizeTextKey(incoming.course_name);

  if (incomingCode) {
    const byCode = existingCourses.find(
      (course) =>
        course.course_code &&
        normalizeTextKey(course.course_code) === incomingCode,
    );
    if (byCode) return byCode;
  }

  return (
    existingCourses.find(
      (course) => normalizeTextKey(course.course_name) === incomingName,
    ) ?? null
  );
}

/**
 * Compares an incoming syllabus preview against existing saved courses.
 * Preserves completion ticks for matching subtopics (case-insensitive, trimmed)
 * and lists every subtopic that would be removed on re-upload.
 */
export function computeSyllabusDiff(
  incoming: SyllabusDocumentInput,
  existingCourses: SyllabusCourse[],
): SyllabusDiff {
  const matchedCourse = findMatchingCourse(incoming, existingCourses);
  if (!matchedCourse) {
    const addedSubtopics = incoming.chapters.flatMap((chapter) =>
      chapter.subtopics.filter((title) => title.trim().length > 0),
    );
    return {
      matchedCourseId: null,
      matchedCourseName: null,
      keptCompletedCount: 0,
      addedSubtopics,
      removedSubtopics: [],
    };
  }

  const existingCompletedKeys = new Set<string>();
  const existingKeys = new Set<string>();
  for (const chapter of matchedCourse.chapters) {
    for (const sub of chapter.subtopics) {
      const key = normalizeTextKey(sub.title);
      existingKeys.add(key);
      if (sub.is_completed) {
        existingCompletedKeys.add(key);
      }
    }
  }

  const incomingKeys = new Set<string>();
  const addedSubtopics: string[] = [];
  let keptCompletedCount = 0;

  for (const chapter of incoming.chapters) {
    for (const rawTitle of chapter.subtopics) {
      const key = normalizeTextKey(rawTitle);
      if (!key) continue;
      if (!incomingKeys.has(key)) {
        incomingKeys.add(key);
        if (existingCompletedKeys.has(key)) {
          keptCompletedCount += 1;
        }
        if (!existingKeys.has(key)) {
          addedSubtopics.push(rawTitle.trim());
        }
      }
    }
  }

  const removedSubtopics: SyllabusDiff["removedSubtopics"] = [];
  for (const chapter of matchedCourse.chapters) {
    for (const sub of chapter.subtopics) {
      const key = normalizeTextKey(sub.title);
      if (!incomingKeys.has(key)) {
        removedSubtopics.push({
          chapterTitle: chapter.title,
          subtopicTitle: sub.title,
          wasCompleted: sub.is_completed,
        });
      }
    }
  }

  return {
    matchedCourseId: matchedCourse.id,
    matchedCourseName: matchedCourse.course_name,
    keptCompletedCount,
    addedSubtopics,
    removedSubtopics,
  };
}

/**
 * Parses a pasted Markdown checklist locally (no AI call needed) when it contains
 * heading lines (e.g. "## Unit 1") and checklist items ("- [ ] Topic" / "- [x] Topic").
 */
export function parseMarkdownChecklist(
  markdown: string,
  courseName: string,
  courseCode: string | null,
): SyllabusDocumentInput | null {
  const lines = markdown.split(/\r?\n/);
  const hasChecklistSyntax = lines.some((line) =>
    /^\s*[-*]\s+\[[ xX]\]\s+/.test(line),
  );
  if (!hasChecklistSyntax) {
    return null;
  }

  const chapters: Array<{ title: string; subtopics: string[] }> = [];
  let current: { title: string; subtopics: string[] } | null = null;

  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line) continue;

    const headingMatch = line.match(/^#{1,4}\s+(.+)$/);
    if (headingMatch) {
      if (current && current.subtopics.length > 0) {
        chapters.push(current);
      }
      current = { title: headingMatch[1].trim(), subtopics: [] };
      continue;
    }

    const taskMatch = line.match(/^[-*]\s+\[[ xX]\]\s+(.+)$/);
    if (taskMatch) {
      if (!current) {
        current = { title: "General", subtopics: [] };
      }
      current.subtopics.push(taskMatch[1].trim());
      continue;
    }

    const bulletMatch = line.match(/^[-*]\s+(.+)$/);
    if (bulletMatch && current) {
      current.subtopics.push(bulletMatch[1].trim());
    }
  }

  if (current && current.subtopics.length > 0) {
    chapters.push(current);
  }

  if (chapters.length === 0) {
    return null;
  }

  return {
    course_name: courseName,
    course_code: courseCode,
    chapters,
  };
}

export function formatCourseAsMarkdown(course: SyllabusCourse): string {
  const title = course.course_code
    ? `# ${course.course_name} (${course.course_code})`
    : `# ${course.course_name}`;

  const sections = course.chapters.map((chapter) => {
    const items = chapter.subtopics.map(
      (sub) => `- [${sub.is_completed ? "x" : " "}] ${sub.title}`,
    );
    return `## ${chapter.title}\n${items.join("\n")}`;
  });

  return [title, ...sections].join("\n\n");
}
