import { MAIL_CATEGORIES } from "../mails/config.ts";
import { normalizeMailCategories } from "../mails/logic.ts";
import { diffDateDays } from "../todo/logic.ts";
import type { TodoPriority } from "../todo/types.ts";
import type {
  ExamDeadlineRow,
  MailDeadlineGroup,
  MailDeadlineRow,
  TodoDeadlineRow,
} from "./types.ts";

export interface RawTodoForDeadlines {
  id: string;
  title: string;
  notes: string | null;
  due_date: string | null;
  priority: TodoPriority;
  is_completed: boolean;
}

export interface RawExamForDeadlines {
  id: string;
  title: string;
  exam_date: string;
  exam_time: string | null;
  room: string | null;
  syllabus_course_id: string | null;
}

export interface RawMailForDeadlines {
  id: string;
  subject: string;
  summary: string | null;
  deadline_date: string;
  gmail_url: string | null;
  course_code: string | null;
  category: string;
  categories: string[] | null;
}

export function groupDeadlinesBySource(input: {
  todayStr: string;
  todos: RawTodoForDeadlines[];
  exams: RawExamForDeadlines[];
  mails: RawMailForDeadlines[];
  courseProgressMap?: Map<string, { name: string; percent: number }>;
}): {
  todos: TodoDeadlineRow[];
  exams: ExamDeadlineRow[];
  mailGroups: MailDeadlineGroup[];
} {
  const todos: TodoDeadlineRow[] = input.todos
    .filter((item) => !item.is_completed && Boolean(item.due_date))
    .map((item) => {
      const dueDate = item.due_date as string;
      return {
        id: item.id,
        title: item.title,
        notes: item.notes,
        due_date: dueDate,
        priority: item.priority,
        daysLeft: diffDateDays(dueDate, input.todayStr),
      };
    })
    .toSorted((a, b) => a.due_date.localeCompare(b.due_date));

  const exams: ExamDeadlineRow[] = input.exams
    .map((exam) => {
      const linked = exam.syllabus_course_id
        ? input.courseProgressMap?.get(exam.syllabus_course_id)
        : undefined;
      return {
        id: exam.id,
        title: exam.title,
        exam_date: exam.exam_date,
        exam_time: exam.exam_time,
        room: exam.room,
        courseName: linked?.name ?? null,
        syllabusPercent: linked ? linked.percent : null,
        daysLeft: diffDateDays(exam.exam_date, input.todayStr),
      };
    })
    .filter((exam) => exam.daysLeft >= 0)
    .toSorted((a, b) => a.exam_date.localeCompare(b.exam_date));

  const buckets = new Map<string, MailDeadlineRow[]>();

  for (const mail of input.mails) {
    const daysLeft = diffDateDays(mail.deadline_date, input.todayStr);
    if (daysLeft < 0) continue;

    const categories = normalizeMailCategories(mail.categories, mail.category);
    const row: MailDeadlineRow = {
      id: mail.id,
      subject: mail.subject,
      summary: mail.summary,
      deadline_date: mail.deadline_date,
      gmail_url: mail.gmail_url,
      course_code: mail.course_code,
      categories,
      daysLeft,
    };

    for (const cat of categories) {
      const list = buckets.get(cat) ?? [];
      list.push(row);
      buckets.set(cat, list);
    }
  }

  const mailGroups: MailDeadlineGroup[] = [];
  const seen = new Set<string>();

  for (const category of MAIL_CATEGORIES) {
    const items = buckets.get(category);
    if (items && items.length > 0) {
      seen.add(category);
      mailGroups.push({
        category,
        items: items.toSorted((a, b) =>
          a.deadline_date.localeCompare(b.deadline_date),
        ),
      });
    }
  }

  // Include any unexpected/custom category labels at the end.
  for (const [category, items] of buckets.entries()) {
    if (!seen.has(category) && items.length > 0) {
      mailGroups.push({
        category,
        items: items.toSorted((a, b) =>
          a.deadline_date.localeCompare(b.deadline_date),
        ),
      });
    }
  }

  return { todos, exams, mailGroups };
}
