import type {
  MailDeadlineItem,
  TodoItem,
  TodoPriority,
  UpcomingDeadlineEntry,
} from "./types.ts";

export function diffDateDays(targetDateStr: string, todayStr: string): number {
  const target = Date.parse(`${targetDateStr}T00:00:00Z`);
  const today = Date.parse(`${todayStr}T00:00:00Z`);
  return Math.round((target - today) / (24 * 60 * 60 * 1000));
}

export function getDueLabel(
  dueDateStr: string | null,
  todayStr: string,
): { label: string; variant: "neutral" | "accent" | "warning" | "danger" } {
  if (!dueDateStr) {
    return { label: "No due date", variant: "neutral" };
  }

  const days = diffDateDays(dueDateStr, todayStr);
  if (days < 0) {
    return {
      label: days === -1 ? "Overdue by 1 day" : `Overdue by ${Math.abs(days)} days`,
      variant: "danger",
    };
  }
  if (days === 0) {
    return { label: "Due today", variant: "warning" };
  }
  if (days === 1) {
    return { label: "Due tomorrow", variant: "warning" };
  }
  if (days <= 3) {
    return { label: `In ${days} days`, variant: "warning" };
  }
  return { label: `In ${days} days`, variant: "accent" };
}

const PRIORITY_RANK: Record<TodoPriority, number> = {
  high: 0,
  medium: 1,
  low: 2,
};

export function sortTodos(todos: TodoItem[]): TodoItem[] {
  return todos.toSorted((a, b) => {
    if (a.is_completed !== b.is_completed) {
      return a.is_completed ? 1 : -1;
    }
    if (a.due_date && b.due_date && a.due_date !== b.due_date) {
      return a.due_date.localeCompare(b.due_date);
    }
    if (a.due_date && !b.due_date) return -1;
    if (!a.due_date && b.due_date) return 1;

    const prioDiff = PRIORITY_RANK[a.priority] - PRIORITY_RANK[b.priority];
    if (prioDiff !== 0) return prioDiff;

    return b.created_at.localeCompare(a.created_at);
  });
}

export function buildUpcomingDeadlines(input: {
  todayStr: string;
  todos: Array<Pick<TodoItem, "id" | "title" | "due_date" | "is_completed">>;
  mailDeadlines: Array<Pick<MailDeadlineItem, "id" | "subject" | "deadline_date">>;
  exams: Array<{ id: string; title: string; exam_date: string }>;
  limit?: number;
}): UpcomingDeadlineEntry[] {
  const entries: UpcomingDeadlineEntry[] = [];

  for (const todo of input.todos) {
    if (todo.is_completed || !todo.due_date) continue;
    const daysLeft = diffDateDays(todo.due_date, input.todayStr);
    if (daysLeft >= -1) {
      entries.push({
        id: `todo-${todo.id}`,
        kind: "task",
        title: todo.title,
        date: todo.due_date,
        href: "/todo",
        daysLeft,
      });
    }
  }

  for (const mail of input.mailDeadlines) {
    const daysLeft = diffDateDays(mail.deadline_date, input.todayStr);
    if (daysLeft >= 0) {
      entries.push({
        id: `mail-${mail.id}`,
        kind: "mail",
        title: mail.subject,
        date: mail.deadline_date,
        href: "/todo",
        daysLeft,
      });
    }
  }

  for (const exam of input.exams) {
    const daysLeft = diffDateDays(exam.exam_date, input.todayStr);
    if (daysLeft >= 0) {
      entries.push({
        id: `exam-${exam.id}`,
        kind: "exam",
        title: exam.title,
        date: exam.exam_date,
        href: "/exams",
        daysLeft,
      });
    }
  }

  return entries
    .toSorted((a, b) => a.date.localeCompare(b.date))
    .slice(0, input.limit ?? 5);
}
