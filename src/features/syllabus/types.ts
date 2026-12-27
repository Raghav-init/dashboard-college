export interface SyllabusSubtopic {
  id: string;
  chapter_id: string;
  title: string;
  is_completed: boolean;
  completed_at: string | null;
  sort_order: number;
}

export interface SyllabusChapter {
  id: string;
  course_id: string;
  title: string;
  sort_order: number;
  subtopics: SyllabusSubtopic[];
}

export interface SyllabusCourse {
  id: string;
  course_name: string;
  course_code: string | null;
  created_at: string;
  updated_at: string;
  chapters: SyllabusChapter[];
}

export interface TheoryCourseRef {
  key: string;
  course_name: string;
  course_code: string | null;
}

export interface SyllabusPageData {
  status: "ok" | "error";
  errorTitle?: string;
  errorMessage?: string;
  theoryCourses: TheoryCourseRef[];
  courses: SyllabusCourse[];
  hasGeminiKey: boolean;
  hasGroqKey: boolean;
  timetableMissingMigration: boolean;
}

export interface SyllabusProgress {
  completed: number;
  total: number;
  percent: number;
}

export interface SyllabusDiff {
  matchedCourseId: string | null;
  matchedCourseName: string | null;
  keptCompletedCount: number;
  addedSubtopics: string[];
  removedSubtopics: Array<{
    chapterTitle: string;
    subtopicTitle: string;
    wasCompleted: boolean;
  }>;
}
