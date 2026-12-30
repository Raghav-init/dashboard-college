export const TODO_PRIORITIES = ["low", "medium", "high"] as const;
export type TodoPriority = (typeof TODO_PRIORITIES)[number];

export interface TodoItem {
  id: string;
  title: string;
  notes: string | null;
  due_date: string | null;
  priority: TodoPriority;
  is_completed: boolean;
  completed_at: string | null;
  created_at: string;
}

export interface MailDeadlineItem {
  id: string;
  subject: string;
  summary: string | null;
  deadline_date: string;
  gmail_url: string | null;
  course_code: string | null;
  is_read?: boolean;
}

export interface TodoPageData {
  status: "ok" | "error";
  errorTitle?: string;
  errorMessage?: string;
  todos: TodoItem[];
  mailDeadlines: MailDeadlineItem[];
  userTimezone: string | null;
}

export interface UpcomingDeadlineEntry {
  id: string;
  kind: "task" | "mail" | "exam";
  title: string;
  date: string;
  href: string;
  daysLeft: number;
}
