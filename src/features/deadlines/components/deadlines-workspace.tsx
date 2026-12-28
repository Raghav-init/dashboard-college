"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  CalendarClock,
  CheckSquare,
  ExternalLink,
  Mail,
} from "lucide-react";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import type { SegregatedDeadlinesData } from "@/features/deadlines/types";
import { formatMailDate } from "@/features/mails/logic";
import { getDueLabel } from "@/features/todo/logic";
import { cn } from "@/lib/utils";

type SourceFilter = "all" | "todo" | "exams" | "mails";

const PRIORITY_BADGE = {
  high: { label: "High", variant: "danger" as const },
  medium: { label: "Medium", variant: "warning" as const },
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

  const filterTabs: Array<{ id: SourceFilter; label: string; count: number }> = [
    { id: "all", label: "All sources", count: totalCount },
    { id: "todo", label: "To-do", count: data.todos.length },
    { id: "exams", label: "Exams", count: data.exams.length },
    { id: "mails", label: "Mails", count: uniqueMailCount },
  ];

  const showTodo = filter === "all" || filter === "todo";
  const showExams = filter === "all" || filter === "exams";
  const showMails = filter === "all" || filter === "mails";

  return (
    <div className="space-y-6">
      <div className="space-y-2">
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-accent hover:text-accent-hover"
        >
          <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Back to home</span>
        </Link>
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div className="space-y-1">
            <h1 className="text-2xl font-semibold tracking-tight text-ink sm:text-3xl">
              Deadlines
            </h1>
            <p className="text-sm text-ink-muted">
              Every upcoming due date grouped separately by source and mail tab.
            </p>
          </div>
          <Badge variant="accent" className="tabular-nums">
            {totalCount} {totalCount === 1 ? "deadline" : "deadlines"}
          </Badge>
        </div>
      </div>

      {data.missingTodosOrExamsMigration ? (
        <Alert variant="warning">
          Run{" "}
          <code translate="no" className="text-ink">
            supabase/migrations/0010_stage5_todo_exams.sql
          </code>{" "}
          in Supabase SQL Editor to include To-do and Exam deadlines here.
        </Alert>
      ) : null}

      {data.missingMailsMigration ? (
        <Alert variant="warning">
          Run{" "}
          <code translate="no" className="text-ink">
            supabase/migrations/0007_stage4_mails.sql
          </code>{" "}
          (and{" "}
          <code translate="no" className="text-ink">
            0009_mail_tabs_v2.sql
          </code>
          ) in Supabase SQL Editor to include Mail deadlines here.
        </Alert>
      ) : null}

      <div
        role="tablist"
        aria-label="Filter deadlines by source"
        className="-mx-1 flex flex-nowrap gap-2 overflow-x-auto px-1 pb-1 sm:flex-wrap sm:overflow-visible"
      >
        {filterTabs.map((tab) => {
          const active = filter === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setFilter(tab.id)}
              className={cn(
                "inline-flex min-h-[38px] shrink-0 items-center gap-2 rounded-lg border px-3 py-1.5 text-sm font-medium whitespace-nowrap transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent",
                active
                  ? "border-accent-solid bg-accent-solid text-white"
                  : "border-line bg-surface text-ink-muted hover:bg-surface-muted hover:text-ink",
              )}
            >
              <span>{tab.label}</span>
              <span
                className={cn(
                  "rounded-full px-1.5 py-0.5 text-[11px] leading-none tabular-nums",
                  active
                    ? "bg-white/20 text-white"
                    : "bg-surface-muted text-ink-muted",
                )}
              >
                {tab.count}
              </span>
            </button>
          );
        })}
      </div>

      {/* To-do deadlines */}
      {showTodo ? (
        <section aria-labelledby="deadlines-todo-heading" className="space-y-3">
          <Card>
            <CardHeader className="pb-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-accent-soft text-accent">
                    <CheckSquare className="h-4 w-4" aria-hidden="true" />
                  </span>
                  <div>
                    <CardTitle id="deadlines-todo-heading">
                      To-do tasks
                    </CardTitle>
                    <CardDescription className="text-xs">
                      Personal tasks with due dates.
                    </CardDescription>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <Badge variant="neutral" className="tabular-nums">
                    {data.todos.length}
                  </Badge>
                  <Link
                    href="/todo"
                    className="text-xs font-medium text-accent hover:underline"
                  >
                    Open To-do
                  </Link>
                </div>
              </div>
            </CardHeader>

            <CardContent>
              {data.todos.length === 0 ? (
                <p className="text-sm text-ink-muted">
                  No dated To-do tasks remaining.
                </p>
              ) : (
                <ul className="divide-y divide-line">
                  {data.todos.map((item) => {
                    const due = getDueLabel(item.due_date, data.todayStr);
                    const priority = PRIORITY_BADGE[item.priority];
                    return (
                      <li
                        key={item.id}
                        className="flex flex-col justify-between gap-2 py-3 first:pt-0 last:pb-0 sm:flex-row sm:items-center"
                      >
                        <div className="min-w-0 space-y-1">
                          <p className="font-medium text-ink">{item.title}</p>
                          {item.notes ? (
                            <p className="truncate text-xs text-ink-muted">
                              {item.notes}
                            </p>
                          ) : null}
                        </div>
                        <div className="flex shrink-0 flex-wrap items-center gap-2">
                          <Badge variant={priority.variant}>
                            {priority.label}
                          </Badge>
                          <Badge variant={due.variant} className="tabular-nums">
                            {due.label}
                          </Badge>
                          <span className="text-xs text-ink-muted tabular-nums">
                            {formatMailDate(item.due_date)}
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
      {showExams ? (
        <section aria-labelledby="deadlines-exams-heading" className="space-y-3">
          <Card>
            <CardHeader className="pb-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-accent-soft text-accent">
                    <CalendarClock className="h-4 w-4" aria-hidden="true" />
                  </span>
                  <div>
                    <CardTitle id="deadlines-exams-heading">Exams</CardTitle>
                    <CardDescription className="text-xs">
                      Upcoming exam dates with linked syllabus progress.
                    </CardDescription>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <Badge variant="neutral" className="tabular-nums">
                    {data.exams.length}
                  </Badge>
                  <Link
                    href="/exams"
                    className="text-xs font-medium text-accent hover:underline"
                  >
                    Open Exams
                  </Link>
                </div>
              </div>
            </CardHeader>

            <CardContent>
              {data.exams.length === 0 ? (
                <p className="text-sm text-ink-muted">
                  No upcoming exams added yet.
                </p>
              ) : (
                <ul className="divide-y divide-line">
                  {data.exams.map((exam) => {
                    const countdown =
                      exam.daysLeft === 0
                        ? "Today"
                        : exam.daysLeft === 1
                          ? "Tomorrow"
                          : `In ${exam.daysLeft} days`;
                    const badgeVariant =
                      exam.daysLeft <= 2
                        ? "danger"
                        : exam.daysLeft <= 7
                          ? "warning"
                          : "accent";
                    return (
                      <li
                        key={exam.id}
                        className="flex flex-col justify-between gap-2 py-3 first:pt-0 last:pb-0 sm:flex-row sm:items-center"
                      >
                        <div className="min-w-0 space-y-1">
                          <p className="font-medium text-ink">{exam.title}</p>
                          <p className="text-xs text-ink-muted">
                            {[
                              exam.courseName,
                              exam.exam_time,
                              exam.room ? `Room ${exam.room}` : null,
                            ]
                              .filter(Boolean)
                              .join(" · ") || formatMailDate(exam.exam_date)}
                          </p>
                          {exam.syllabusPercent !== null ? (
                            <div className="flex items-center gap-2 pt-0.5">
                              <div className="h-1.5 w-28 overflow-hidden rounded-full bg-surface-muted">
                                <div
                                  className="h-full rounded-full bg-accent-solid transition-[width] duration-200"
                                  style={{ width: `${exam.syllabusPercent}%` }}
                                />
                              </div>
                              <span className="text-[11px] text-ink-muted tabular-nums">
                                {exam.syllabusPercent}% syllabus done
                              </span>
                            </div>
                          ) : null}
                        </div>

                        <div className="flex shrink-0 flex-wrap items-center gap-2">
                          <Badge variant={badgeVariant} className="tabular-nums">
                            {countdown}
                          </Badge>
                          <span className="text-xs text-ink-muted tabular-nums">
                            {formatMailDate(exam.exam_date)}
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

      {/* Mail deadlines segregated by tab */}
      {showMails ? (
        <section aria-labelledby="deadlines-mails-heading" className="space-y-3">
          <Card>
            <CardHeader className="pb-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-accent-soft text-accent">
                    <Mail className="h-4 w-4" aria-hidden="true" />
                  </span>
                  <div>
                    <CardTitle id="deadlines-mails-heading">
                      Mail deadlines by tab
                    </CardTitle>
                    <CardDescription className="text-xs">
                      Due dates extracted from your synced emails, grouped by
                      tab.
                    </CardDescription>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <Badge variant="neutral" className="tabular-nums">
                    {uniqueMailCount}
                  </Badge>
                  <Link
                    href="/mails"
                    className="text-xs font-medium text-accent hover:underline"
                  >
                    Open Mails
                  </Link>
                </div>
              </div>
            </CardHeader>

            <CardContent>
              {data.mailGroups.length === 0 ? (
                <p className="text-sm text-ink-muted">
                  No upcoming mail deadlines right now.
                </p>
              ) : (
                <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                  {data.mailGroups.map((group) => (
                    <div
                      key={group.category}
                      className="flex min-w-0 flex-col rounded-xl border border-line bg-canvas/50 p-4"
                    >
                      <div className="mb-3 flex items-center justify-between gap-2 border-b border-line pb-2">
                        <h3 className="text-sm font-semibold text-ink">
                          {group.category}
                        </h3>
                        <Badge variant="neutral" className="tabular-nums">
                          {group.items.length}
                        </Badge>
                      </div>

                      <ul className="divide-y divide-line">
                        {group.items.map((mail) => {
                          const due = getDueLabel(
                            mail.deadline_date,
                            data.todayStr,
                          );
                          return (
                            <li
                              key={`${group.category}-${mail.id}`}
                              className="space-y-1.5 py-2.5 first:pt-0 last:pb-0"
                            >
                              <div className="flex items-start justify-between gap-2">
                                <p className="min-w-0 break-words text-sm font-medium text-ink">
                                  {mail.subject}
                                </p>
                                <Badge
                                  variant={due.variant}
                                  className="shrink-0 tabular-nums"
                                >
                                  {due.label}
                                </Badge>
                              </div>
                              {mail.summary ? (
                                <p className="line-clamp-2 text-xs text-ink-muted">
                                  {mail.summary}
                                </p>
                              ) : null}
                              <div className="flex flex-wrap items-center gap-3 text-xs text-ink-muted">
                                <span className="tabular-nums">
                                  Due {formatMailDate(mail.deadline_date)}
                                </span>
                                {mail.course_code ? (
                                  <Badge
                                    variant="accent"
                                    className="text-[11px]"
                                  >
                                    {mail.course_code}
                                  </Badge>
                                ) : null}
                                {mail.gmail_url ? (
                                  <a
                                    href={mail.gmail_url}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="inline-flex items-center gap-1 font-medium text-accent hover:underline"
                                  >
                                    <span>Open in Gmail</span>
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
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </section>
      ) : null}
    </div>
  );
}
