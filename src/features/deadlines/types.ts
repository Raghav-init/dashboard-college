import type { MailCategory } from "@/features/mails/config";
import type { TodoPriority } from "@/features/todo/types";

export interface TodoDeadlineRow {
  id: string;
  title: string;
  notes: string | null;
  due_date: string;
  priority: TodoPriority;
  daysLeft: number;
}

export interface ExamDeadlineRow {
  id: string;
  title: string;
  exam_date: string;
  exam_time: string | null;
  room: string | null;
  courseName: string | null;
  syllabusPercent: number | null;
  daysLeft: number;
}

export interface MailDeadlineRow {
  id: string;
  subject: string;
  summary: string | null;
  deadline_date: string;
  gmail_url: string | null;
  course_code: string | null;
  categories: string[];
  daysLeft: number;
}

export interface MailDeadlineGroup {
  category: MailCategory | string;
  items: MailDeadlineRow[];
}

export interface SegregatedDeadlinesData {
  status: "ok" | "error";
  errorTitle?: string;
  errorMessage?: string;
  todayStr: string;
  todos: TodoDeadlineRow[];
  exams: ExamDeadlineRow[];
  mailGroups: MailDeadlineGroup[];
  missingTodosOrExamsMigration: boolean;
  missingMailsMigration: boolean;
}
