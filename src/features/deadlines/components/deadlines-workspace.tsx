"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import {
  CalendarClock,
  CheckSquare,
  ExternalLink,
  Mail,
} from "lucide-react";
import { SegmentedControl } from "@/components/segmented-control";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import type { SegregatedDeadlinesData } from "@/features/deadlines/types";
import { diffDateDays } from "@/features/todo/logic";
import {
  cleanSubjectDisplay,
  formatCompactDate,
} from "@/lib/display-format";
import { getCompactDueLabel, getUrgencyBadgeClass } from "@/lib/urgency";
import { cn } from "@/lib/utils";

type SourceFilter = "all" | "todo" | "exams" | "mails";

const PRIORITY_BADGE = {
  high: { label: "High", variant: "danger" as const },
  medium: { label: "Med", variant: "warning" as const },
  low: { label: "Low", variant: "neutral" as const },
};

export function DeadlinesWorkspace({
  data,
}: {
  data: SegregatedDeadlinesData;
}) {
  const [filter, setFilter] = useState<SourceFilter>("all");

  const uniqueMailCount = useMemo(() => {
    const ids = new Set<string>();
    for (const group of data.mailGroups) {
      for (const item of group.items) {
        ids.add(item.id);
      }
    }
    return ids.size;
  }, [data.mailGroups]);

  const totalCount = data.todos.length + data.exams.length + uniqueMailCount;

  const showTodo = filter === "all" || filter === "todo";
  const showExams = filter === "all" || filter === "exams";
  const showMails = filter === "all" || filter === "mails";

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div className="space-y-1">
          <h1 className="type-t2">Deadlines</h1>
          <p className="type-t4">
            Upcoming due dates grouped by source.
          </p>
        </div>

        <SegmentedControl
          ariaLabel="Filter deadlines by source"
          value={filter}
          onChange={setFilter}
          options={[
            { value: "all", label: "All", count: totalCount },
            { value: "todo", label: "To-do", count: data.todos.length },
            { value: "exams", label: "Exams", count: data.exams.length },
            { value: "mails", label: "Mails", count: uniqueMailCount },
          ]}
        />
      </div>

      {data.missingTodosOrExamsMigration ? (
        <Alert variant="warning">
          Run{" "}
          <code translate="no" className="font-mono text-[var(--text-primary)]">
            supabase/migrations/0010_stage5_todo_exams.sql
          </code>{" "}
          to include To-do and Exam deadlines.
        </Alert>
      ) : null}

      {data.missingMailsMigration ? (
        <Alert variant="warning">
          Run{" "}
          <code translate="no" className="font-mono text-[var(--text-primary)]">
            supabase/migrations/0007_stage4_mails.sql
          </code>{" "}
          and{" "}
          <code translate="no" className="font-mono text-[var(--text-primary)]">
            0009_mail_tabs_v2.sql
          </code>{" "}
          to include Mail deadlines.
        </Alert>
      ) : null}

      {/* Auto-collapse empty To-do / Exams into compact 1-line summary bar */}
      {filter === "all" && (data.todos.length === 0 || data.exams.length === 0) ? (
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 py-2.5 text-xs text-[var(--text-muted)]">
          {data.todos.length === 0 ? (
            <Link
              href="/todo"
              className="inline-flex items-center gap-1.5 hover:text-[var(--text-primary)]"
            >
              <CheckSquare className="h-3.5 w-3.5" aria-hidden="true" />
              <span className="font-mono tabular-nums">To-do (0)</span>
            </Link>
          ) : null}
          {data.exams.length === 0 ? (
            <Link
              href="/exams"
              className="inline-flex items-center gap-1.5 hover:text-[var(--text-primary)]"
            >
              <CalendarClock className="h-3.5 w-3.5" aria-hidden="true" />
              <span className="font-mono tabular-nums">Exams (0)</span>
            </Link>
          ) : null}
          <span className="text-[var(--text-muted)]/80">
            No upcoming items in collapsed sources.
          </span>
        </div>
      ) : null}

      {/* To-do deadlines */}
      {showTodo && (data.todos.length > 0 || filter === "todo") ? (
        <section aria-labelledby="deadlines-todo-heading" className="space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h2 id="deadlines-todo-heading" className="type-t5">
              To-do tasks ({data.todos.length})
            </h2>
            <Link
              href="/todo"
              className="text-xs font-medium text-[var(--accent)] hover:underline"
            >
              Open To-do
            </Link>
          </div>

          <Card>
            <CardContent className="p-4 sm:p-5">
              {data.todos.length === 0 ? (
                <p className="type-t4">No dated tasks remaining.</p>
              ) : (
                <ul className="divide-y divide-[var(--border-subtle)]">
                  {data.todos.map((item) => {
                    const daysLeft = diffDateDays(item.due_date, data.todayStr);
                    const priority = PRIORITY_BADGE[item.priority];
                    return (
                      <li
                        key={item.id}
                        className="flex flex-col justify-between gap-2 py-3 first:pt-0 last:pb-0 sm:flex-row sm:items-center"
                      >
                        <div className="min-w-0 space-y-0.5">
                          <p className="type-t3">{item.title}</p>
                          {item.notes ? (
                            <p className="type-t4 truncate">{item.notes}</p>
                          ) : null}
                        </div>
                        <div className="flex shrink-0 items-center gap-2">
                          <Badge variant={priority.variant}>
                            {priority.label}
                          </Badge>
                          <span
                            className={cn(
                              "type-t6 rounded-md border px-2 py-0.5 text-[11px]",
                              getUrgencyBadgeClass(daysLeft),
                            )}
                          >
                            {getCompactDueLabel(daysLeft)}
                          </span>
                          <span className="type-t6 text-[11px] text-[var(--text-muted)]">
                            {formatCompactDate(item.due_date)}
                          </span>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              )}
            </CardContent>
          </Card>
        </section>
      ) : null}

      {/* Exam deadlines */}
      {showExams && (data.exams.length > 0 || filter === "exams") ? (
        <section aria-labelledby="deadlines-exams-heading" className="space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h2 id="deadlines-exams-heading" className="type-t5">
              Exams ({data.exams.length})
            </h2>
            <Link
              href="/exams"
              className="text-xs font-medium text-[var(--accent)] hover:underline"
            >
              Open Exams
            </Link>
          </div>

          <Card>
            <CardContent className="p-4 sm:p-5">
              {data.exams.length === 0 ? (
                <p className="type-t4">No upcoming exams added.</p>
              ) : (
                <ul className="divide-y divide-[var(--border-subtle)]">
                  {data.exams.map((exam) => (
                    <li
                      key={exam.id}
                      className="flex flex-col justify-between gap-2 py-3 first:pt-0 last:pb-0 sm:flex-row sm:items-center"
                    >
                      <div className="min-w-0 space-y-1">
                        <p className="type-t3">{exam.title}</p>
                        <p className="type-t6 text-[11px] text-[var(--text-muted)]">
                          {[
                            exam.courseName,
                            exam.exam_time,
                            exam.room ? `Room ${exam.room}` : null,
                          ]
                            .filter(Boolean)
                            .join(" · ") || formatCompactDate(exam.exam_date)}
                        </p>
                        {exam.syllabusPercent !== null ? (
                          <div className="flex items-center gap-2 pt-0.5">
                            <div className="h-1.5 w-28 overflow-hidden rounded-full bg-[var(--bg-elevated)]">
                              <div
                                className="h-full rounded-full bg-[var(--accent)] transition-[width] duration-200"
                                style={{ width: `${exam.syllabusPercent}%` }}
                              />
                            </div>
                            <span className="type-t6 text-[11px] text-[var(--text-muted)]">
                              {exam.syllabusPercent}%
                            </span>
                          </div>
                        ) : null}
                      </div>

                      <div className="flex shrink-0 items-center gap-2">
                        <span
                          className={cn(
                            "type-t6 rounded-md border px-2 py-0.5 text-[11px]",
                            getUrgencyBadgeClass(exam.daysLeft),
                          )}
                        >
                          {getCompactDueLabel(exam.daysLeft)}
                        </span>
                        <span className="type-t6 text-[11px] text-[var(--text-muted)]">
                          {formatCompactDate(exam.exam_date)}
                        </span>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </CardContent>
          </Card>
        </section>
      ) : null}

      {/* Mail deadlines segregated by tab — expanded 2–3 column grid */}
      {showMails ? (
        <section aria-labelledby="deadlines-mails-heading" className="space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h2
              id="deadlines-mails-heading"
              className="type-t5 inline-flex items-center gap-1.5"
            >
              <Mail className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Mail deadlines by tab ({uniqueMailCount})</span>
            </h2>
            <Link
              href="/mails"
              className="text-xs font-medium text-[var(--accent)] hover:underline"
            >
              Open Mails
            </Link>
          </div>

          {data.mailGroups.length === 0 ? (
            <Card>
              <CardContent className="p-8 text-center">
                <p className="type-t3">All caught up</p>
                <p className="type-t4 mt-1">No upcoming mail deadlines.</p>
              </CardContent>
            </Card>
          ) : (
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
              {data.mailGroups.map((group) => (
                <Card key={group.category} className="flex min-w-0 flex-col">
                  <CardHeader className="flex-row items-center justify-between space-y-0 border-b border-[var(--border-subtle)] px-4 py-3">
                    <CardTitle className="text-[13px] font-semibold">
                      {group.category}
                    </CardTitle>
                    <Badge variant="neutral">{group.items.length}</Badge>
                  </CardHeader>

                  <CardContent className="flex-1 p-4">
                    <ul className="divide-y divide-[var(--border-subtle)]">
                      {group.items.map((mail) => {
                        const daysLeft = diffDateDays(
                          mail.deadline_date,
                          data.todayStr,
                        );
                        const cleaned = cleanSubjectDisplay(mail.subject);
                        return (
                          <li
                            key={`${group.category}-${mail.id}`}
                            className="space-y-1.5 py-3 first:pt-0 last:pb-0"
                          >
                            <div className="flex items-start justify-between gap-2.5">
                              <p
                                title={mail.subject}
                                className="line-clamp-2 min-w-0 flex-1 text-[13px] font-medium leading-snug text-[var(--text-primary)]"
                              >
                                {cleaned}
                              </p>
                              <span
                                className={cn(
                                  "type-t6 shrink-0 rounded-md border px-2 py-0.5 text-[11px] whitespace-nowrap",
                                  getUrgencyBadgeClass(daysLeft),
                                )}
                              >
                                {getCompactDueLabel(daysLeft)}
                              </span>
                            </div>

                            {mail.summary ? (
                              <p className="type-t4 line-clamp-2 text-xs">
                                {mail.summary}
                              </p>
                            ) : null}

                            <div className="flex flex-wrap items-center gap-2 pt-0.5">
                              <span className="type-t6 text-[11px] text-[var(--text-muted)]">
                                Due {formatCompactDate(mail.deadline_date)}
                              </span>
                              {mail.course_code ? (
                                <Badge variant="accent" translate="no">
                                  {mail.course_code}
                                </Badge>
                              ) : null}
                              {mail.gmail_url ? (
                                <a
                                  href={mail.gmail_url}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="ml-auto inline-flex items-center gap-1 text-[11px] font-medium text-[var(--accent)] hover:underline"
                                >
                                  <span>Gmail</span>
                                  <ExternalLink
                                    className="h-3 w-3"
                                    aria-hidden="true"
                                  />
                                </a>
                              ) : null}
                            </div>
                          </li>
                        );
                      })}
                    </ul>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </section>
      ) : null}
    </div>
  );
}
