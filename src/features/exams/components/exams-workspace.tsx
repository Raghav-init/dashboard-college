"use client";

import { useActionState, useState, useTransition } from "react";
import Link from "next/link";
import { CalendarClock, Plus, Trash2 } from "lucide-react";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input, Label } from "@/components/ui/input";
import {
  addExamAction,
  deleteExamAction,
  type ExamActionResult,
} from "@/features/exams/actions";
import { ExamsUploadCard } from "@/features/exams/components/exams-upload-card";
import { getExamCountdown, sortExamsSoonestFirst } from "@/features/exams/logic";
import type { ExamCourseOption, ExamItem } from "@/features/exams/types";
import { formatMailDate, getDateStringInTimezone } from "@/features/mails/logic";
import { formatTimeShort } from "@/features/timetable/logic";
import { cn } from "@/lib/utils";

interface ExamsWorkspaceProps {
  exams: ExamItem[];
  courses: ExamCourseOption[];
  userTimezone: string | null;
  hasGeminiKey: boolean;
  hasGroqKey: boolean;
}

const initialState: ExamActionResult = { ok: false };

export function ExamsWorkspace({
  exams,
  courses,
  userTimezone,
  hasGeminiKey,
  hasGroqKey,
}: ExamsWorkspaceProps) {
  const [actionError, setActionError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();
  const [addState, addAction, isAdding] = useActionState(
    addExamAction,
    initialState,
  );

  const todayStr = getDateStringInTimezone(new Date(), userTimezone);
  const sortedExams = sortExamsSoonestFirst(exams, todayStr);
  const courseById = new Map(courses.map((course) => [course.id, course]));

  const handleDelete = (exam: ExamItem) => {
    if (
      typeof window !== "undefined" &&
      !window.confirm(`Delete exam "${exam.title}"?`)
    ) {
      return;
    }
    setActionError(null);
    startTransition(async () => {
      const res = await deleteExamAction(exam.id);
      if (!res.ok) setActionError(res.error ?? "Could not delete exam.");
    });
  };

  return (
    <div className="space-y-6">
      <ExamsUploadCard
        courses={courses}
        hasGeminiKey={hasGeminiKey}
        hasGroqKey={hasGroqKey}
      />

      <Card>
        <CardHeader className="pb-4">
          <div className="flex items-center gap-2.5">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-accent-soft text-accent">
              <Plus className="h-4 w-4" aria-hidden="true" />
            </span>
            <CardTitle>Add an exam</CardTitle>
          </div>
          <CardDescription>
            Link an exam to any saved Syllabus course to see its live progress
            next to the countdown.
          </CardDescription>
        </CardHeader>

        <CardContent>
          <form action={addAction} className="space-y-3">
            <div className="grid gap-3 sm:grid-cols-12">
              <div className="space-y-1.5 sm:col-span-5">
                <Label htmlFor="exam-title">Exam title</Label>
                <Input
                  id="exam-title"
                  name="title"
                  placeholder="e.g. Midterm Exam…"
                  required
                  disabled={isAdding}
                />
              </div>

              <div className="space-y-1.5 sm:col-span-4">
                <Label htmlFor="exam-date">Exam date</Label>
                <Input
                  id="exam-date"
                  name="exam_date"
                  type="date"
                  required
                  disabled={isAdding}
                />
              </div>

              <div className="space-y-1.5 sm:col-span-3">
                <Label htmlFor="exam-time">Time (optional)</Label>
                <Input
                  id="exam-time"
                  name="exam_time"
                  type="time"
                  disabled={isAdding}
                />
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="exam-room">Room (optional)</Label>
                <Input
                  id="exam-room"
                  name="room"
                  placeholder="e.g. Hall A…"
                  disabled={isAdding}
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="exam-course">
                  Linked syllabus course (optional)
                </Label>
                <select
                  id="exam-course"
                  name="syllabus_course_id"
                  defaultValue=""
                  disabled={isAdding}
                  className="flex h-10 w-full rounded-lg border border-line-strong bg-surface px-3 text-sm text-ink"
                >
                  <option value="">No linked course</option>
                  {courses.map((course) => (
                    <option key={course.id} value={course.id}>
                      {course.course_code
                        ? `${course.course_name} (${course.course_code})`
                        : course.course_name}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {addState.error ? (
              <p role="alert" aria-live="polite" className="text-xs text-danger">
                {addState.error}
              </p>
            ) : null}
            {addState.ok && addState.message ? (
              <p role="status" aria-live="polite" className="text-xs text-ok">
                {addState.message}
              </p>
            ) : null}

            <Button type="submit" disabled={isAdding}>
              {isAdding ? "Adding…" : "Add exam"}
            </Button>
          </form>
        </CardContent>
      </Card>

      {actionError ? (
        <Alert variant="error">
          <p aria-live="polite">{actionError}</p>
        </Alert>
      ) : null}

      <section aria-labelledby="exams-list-heading" className="space-y-3">
        <div className="flex items-center gap-2">
          <CalendarClock className="h-4 w-4 text-accent" aria-hidden="true" />
          <h2
            id="exams-list-heading"
            className="scroll-mt-20 text-sm font-semibold text-ink"
          >
            Exam countdown ({sortedExams.length})
          </h2>
        </div>

        {sortedExams.length === 0 ? (
          <Card>
            <CardContent className="p-6 text-center text-sm text-ink-muted">
              No exams added yet. Add your first exam date above.
            </CardContent>
          </Card>
        ) : (
          <div className="space-y-3">
            {sortedExams.map((exam) => {
              const countdown = getExamCountdown(exam.exam_date, todayStr);
              const linkedCourse = exam.syllabus_course_id
                ? courseById.get(exam.syllabus_course_id)
                : null;

              const shortCountdown =
                countdown.status === "passed"
                  ? "Done"
                  : countdown.daysLeft === 0
                    ? "Today"
                    : `${countdown.daysLeft}d`;

              return (
                <Card
                  key={exam.id}
                  className={cn(
                    countdown.status === "passed" ? "opacity-65" : "",
                  )}
                >
                  <CardContent className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:gap-4">
                    <div
                      className={cn(
                        "flex h-14 w-16 shrink-0 flex-col items-center justify-center rounded-xl border text-center tabular-nums sm:h-16 sm:w-18",
                        countdown.variant === "danger"
                          ? "border-danger/30 bg-danger-soft text-danger"
                          : countdown.variant === "warning"
                            ? "border-warning/30 bg-warning-soft text-warning"
                            : countdown.variant === "accent"
                              ? "border-accent/25 bg-accent-soft text-accent"
                              : "border-line bg-surface-muted text-ink-muted",
                      )}
                    >
                      <span className="text-lg font-bold leading-none sm:text-xl">
                        {shortCountdown}
                      </span>
                      <span className="mt-1 text-[10px] font-medium leading-none">
                        {countdown.status === "passed"
                          ? "passed"
                          : countdown.daysLeft === 0
                            ? "exam day"
                            : "left"}
                      </span>
                    </div>

                    <div className="min-w-0 flex-1 space-y-2.5">
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0 space-y-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <p className="break-words text-base font-semibold text-ink">
                              {exam.title}
                            </p>
                            <Badge
                              variant={countdown.variant}
                              className="tabular-nums"
                            >
                              {countdown.label}
                            </Badge>
                          </div>

                          <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-ink-muted tabular-nums">
                            <span>{formatMailDate(exam.exam_date)}</span>
                            {exam.exam_time ? (
                              <span>{formatTimeShort(exam.exam_time)}</span>
                            ) : null}
                            {exam.room ? <span>Room {exam.room}</span> : null}
                          </div>
                        </div>

                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          disabled={isPending}
                          aria-label={`Delete exam ${exam.title}`}
                          onClick={() => handleDelete(exam)}
                        >
                          <Trash2
                            className="h-4 w-4 text-ink-muted hover:text-danger"
                            aria-hidden="true"
                          />
                        </Button>
                      </div>

                      {linkedCourse ? (
                        <div className="space-y-1.5 rounded-lg border border-line bg-canvas/50 p-3">
                          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                            <Link
                              href="/syllabus"
                              className="font-medium text-accent hover:underline"
                            >
                              {linkedCourse.course_name}
                              {linkedCourse.course_code
                                ? ` (${linkedCourse.course_code})`
                                : ""}
                            </Link>
                            <span className="font-semibold text-ink tabular-nums">
                              {linkedCourse.percent}% ({linkedCourse.completed}/
                              {linkedCourse.total})
                            </span>
                          </div>
                          <div
                            role="progressbar"
                            aria-label={`${linkedCourse.course_name} syllabus progress`}
                            aria-valuemin={0}
                            aria-valuemax={100}
                            aria-valuenow={linkedCourse.percent}
                            className="h-2 w-full overflow-hidden rounded-full bg-surface-muted"
                          >
                            <div
                              className={cn(
                                "h-full rounded-full transition-[width] duration-200",
                                linkedCourse.percent === 100 &&
                                  linkedCourse.total > 0
                                  ? "bg-ok"
                                  : "bg-accent-solid",
                              )}
                              style={{ width: `${linkedCourse.percent}%` }}
                            />
                          </div>
                        </div>
                      ) : null}
                    </div>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
