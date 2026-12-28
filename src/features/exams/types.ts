export interface ExamChapterOption {
  id: string;
  title: string;
  completed: number;
  total: number;
}

export interface ExamCourseOption {
  id: string;
  course_name: string;
  course_code: string | null;
  completed: number;
  total: number;
  percent: number;
  chapters: ExamChapterOption[];
}

export interface ExamItem {
  id: string;
  title: string;
  exam_date: string;
  exam_time: string | null;
  room: string | null;
  syllabus_course_id: string | null;
  covered_chapter_ids: string[];
  created_at: string;
}

export interface ExamsPageData {
  status: "ok" | "error";
  errorTitle?: string;
  errorMessage?: string;
  exams: ExamItem[];
  courses: ExamCourseOption[];
  userTimezone: string | null;
  hasGeminiKey: boolean;
  hasGroqKey: boolean;
  scopeMigrationMissing: boolean;
}

export interface ExamCountdown {
  daysLeft: number;
  label: string;
  variant: "neutral" | "accent" | "warning" | "danger";
  status: "today" | "soon" | "upcoming" | "passed";
}
