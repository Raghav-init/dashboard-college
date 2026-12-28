import type {
  ExamCountdown,
  ExamCourseOption,
  ExamItem,
} from "./types.ts";

export function calculateScopedExamProgress(
  course: ExamCourseOption,
  coveredChapterIds: string[],
): {
  completed: number;
  total: number;
  percent: number;
  coveredChapterCount: number;
  coveredTitles: string[];
  isScoped: boolean;
} {
  if (!coveredChapterIds || coveredChapterIds.length === 0) {
    return {
      completed: course.completed,
      total: course.total,
      percent: course.percent,
      coveredChapterCount: course.chapters.length,
      coveredTitles: [],
      isScoped: false,
    };
  }

  const selectedSet = new Set(coveredChapterIds);
  const matching = course.chapters.filter((ch) => selectedSet.has(ch.id));
  if (matching.length === 0) {
    return {
      completed: course.completed,
      total: course.total,
      percent: course.percent,
      coveredChapterCount: course.chapters.length,
      coveredTitles: [],
      isScoped: false,
    };
  }

  const completed = matching.reduce((sum, ch) => sum + ch.completed, 0);
  const total = matching.reduce((sum, ch) => sum + ch.total, 0);
  const percent = total > 0 ? Math.round((completed / total) * 100) : 0;

  return {
    completed,
    total,
    percent,
    coveredChapterCount: matching.length,
    coveredTitles: matching.map((ch) => ch.title),
    isScoped: true,
  };
}

export function getExamCountdown(
  examDateStr: string,
  todayStr: string,
): ExamCountdown {
  const examMs = Date.parse(`${examDateStr}T00:00:00Z`);
  const todayMs = Date.parse(`${todayStr}T00:00:00Z`);
  const daysLeft = Math.round((examMs - todayMs) / (24 * 60 * 60 * 1000));

  if (daysLeft < 0) {
    return {
      daysLeft,
      label: daysLeft === -1 ? "Passed yesterday" : "Passed",
      variant: "neutral",
      status: "passed",
    };
  }
  if (daysLeft === 0) {
    return {
      daysLeft: 0,
      label: "Today",
      variant: "danger",
      status: "today",
    };
  }
  if (daysLeft === 1) {
    return {
      daysLeft: 1,
      label: "1 day left",
      variant: "warning",
      status: "soon",
    };
  }
  if (daysLeft <= 7) {
    return {
      daysLeft,
      label: `${daysLeft} days left`,
      variant: "warning",
      status: "soon",
    };
  }

  return {
    daysLeft,
    label: `${daysLeft} days left`,
    variant: "accent",
    status: "upcoming",
  };
}

export function sortExamsSoonestFirst(
  exams: ExamItem[],
  todayStr: string,
): ExamItem[] {
  return exams.toSorted((a, b) => {
    const aPassed = a.exam_date < todayStr;
    const bPassed = b.exam_date < todayStr;
    if (aPassed !== bPassed) {
      return aPassed ? 1 : -1;
    }
    return aPassed
      ? b.exam_date.localeCompare(a.exam_date)
      : a.exam_date.localeCompare(b.exam_date);
  });
}
