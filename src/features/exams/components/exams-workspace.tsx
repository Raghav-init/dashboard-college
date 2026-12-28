"use client";

import { useActionState, useState, useTransition } from "react";
import Link from "next/link";
import { CalendarClock, Plus, Trash2, X } from "lucide-react";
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
import {
  calculateScopedExamProgress,
  getExamCountdown,
  sortExamsSoonestFirst,
} from "@/features/exams/logic";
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
  scopeMigrationMissing: boolean;
}

const initialState: ExamActionResult = { ok: false };

export function ExamsWorkspace({
  exams,
  courses,
  userTimezone,
  hasGeminiKey,
  hasGroqKey,
  scopeMigrationMissing,
}: ExamsWorkspaceProps) {
  const [showAddForm, setShowAddForm] = useState(false);
  const [selectedCourseId, setSelectedCourseId] = useState("");
  const [selectedChapterIds, setSelectedChapterIds] = useState<string[]>([]);
  const [actionError, setActionError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();
  const [addState, addAction, isAdding] = useActionState(
    addExamAction,
    initialState,
  );

  const todayStr = getDateStringInTimezone(new Date(), userTimezone);
  const sortedExams = sortExamsSoonestFirst(exams, todayStr);
  const courseById = new Map(courses.map((course) => [course.id, course]));
  const selectedCourse = selectedCourseId
    ? courseById.get(selectedCourseId) ?? null
    : null;

  const handleCourseChange = (courseId: string) => {
    setSelectedCourseId(courseId);
    setSelectedChapterIds([]);
  };

  const toggleChapter = (chapterId: string) => {
    setSelectedChapterIds((prev) =>
      prev.includes(chapterId)
        ? prev.filter((id) => id !== chapterId)
        : [...prev, chapterId],
    );
  };

  const selectUpToChapter = (chapterIndex: number) => {
    if (!selectedCourse) return;
    setSelectedChapterIds(
      selectedCourse.chapters.slice(0, chapterIndex + 1).map((ch) => ch.id),
    );
  };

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
      {scopeMigrationMissing ? (
        <Alert variant="warning">
          Run{" "}
          <code translate="no" className="text-ink">
            supabase/migrations/0012_exam_scope.sql
          </code>{" "}
          in Supabase SQL Editor to save chapter-level exam scope. Full course
          progress is shown until then.
        </Alert>
      ) : null}

      {/* Guided prompt: Do you have upcoming exams? */}
      <Card>
        <CardHeader className={showAddForm ? "pb-3" : "p-4 sm:p-5"}>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex min-w-0 items-center gap-2.5">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-accent-soft text-accent">
                <Plus className="h-4 w-4" aria-hidden="true" />
              </span>
              <div className="min-w-0">
                <CardTitle>Do you have any upcoming exams?</CardTitle>
                {!showAddForm ? (
                  <p className="text-xs text-ink-muted">
                    Pick a theory course from your Syllabus, set the exam date,
                    and choose which chapters are coming.
                  </p>
                ) : null}
              </div>
            </div>
            <Button
              type="button"
              variant={showAddForm ? "outline" : "default"}
              size="sm"
              aria-expanded={showAddForm}
              onClick={() => setShowAddForm((prev) => !prev)}
            >
              {showAddForm ? (
                <>
                  <X className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Close</span>
                </>
              ) : (
                <>
                  <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Yes, add exam</span>
                </>
              )}
            </Button>
          </div>
          {showAddForm ? (
            <CardDescription>
              Only theory courses from your{" "}
              <Link
                href="/syllabus"
                className="font-medium text-accent underline-offset-2 hover:underline"
              >
                Syllabus
              </Link>{" "}
              tab appear here (labs and practicals are excluded automatically).
            </CardDescription>
          ) : null}
        </CardHeader>

        {showAddForm ? (
          <CardContent>
            {courses.length === 0 ? (
              <Alert variant="info">
                No theory courses have saved syllabi yet. Upload your theory
                course syllabus in{" "}
                <Link
                  href="/syllabus"
                  className="font-medium text-accent underline-offset-2 hover:underline"
                >
                  Syllabus
                </Link>{" "}
                first so you can pick the exact chapters for your exam.
              </Alert>
            ) : null}

            <form action={addAction} className="mt-3 space-y-4">
              {/* Step 1: Theory course & Step 2: Date */}
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label htmlFor="exam-course">1. Which theory course?</Label>
                  <select
                    id="exam-course"
                    name="syllabus_course_id"
                    value={selectedCourseId}
                    onChange={(event) => handleCourseChange(event.target.value)}
                    required
                    disabled={isAdding || courses.length === 0}
                    className="flex h-10 w-full rounded-lg border border-line-strong bg-surface px-3 text-sm text-ink"
                  >
                    <option value="">Select a syllabus course…</option>
                    {courses.map((course) => (
                      <option key={course.id} value={course.id}>
                        {course.course_code
                          ? `${course.course_name} (${course.course_code})`
                          : course.course_name}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="exam-date">2. When is the exam?</Label>
                  <Input
                    id="exam-date"
                    name="exam_date"
                    type="date"
                    required
                    disabled={isAdding}
                  />
                </div>
              </div>

              {/* Step 3: Till where is the course coming? */}
              {selectedCourse ? (
                <div className="space-y-2.5 rounded-xl border border-line bg-canvas/50 p-3.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="text-sm font-medium text-ink">
                      3. Till where is the syllabus coming?
                    </p>
                    <span className="text-xs text-ink-muted tabular-nums">
                      {selectedChapterIds.length === 0
                        ? "All chapters (default)"
                        : `${selectedChapterIds.length} of ${selectedCourse.chapters.length} selected`}
                    </span>
                  </div>

                  {selectedCourse.chapters.length === 0 ? (
                    <p className="text-xs text-ink-muted">
                      No chapters uploaded yet for {selectedCourse.course_name}.
                    </p>
                  ) : (
                    <ul className="space-y-1.5">
                      {selectedCourse.chapters.map((chapter, idx) => {
                        const checked = selectedChapterIds.includes(chapter.id);
                        return (
                          <li
                            key={chapter.id}
                            className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-line bg-surface px-3 py-2 text-xs"
                          >
                            <label className="flex min-w-0 flex-1 cursor-pointer items-center gap-2.5">
                              <input
                                type="checkbox"
                                name="covered_chapter_ids"
                                value={chapter.id}
                                checked={checked}
                                onChange={() => toggleChapter(chapter.id)}
                                className="h-4 w-4 shrink-0 accent-accent"
                              />
                              <span className="min-w-0 break-words font-medium text-ink">
                                {chapter.title}
                              </span>
                            </label>
                            <div className="flex shrink-0 items-center gap-2">
                              <span className="text-ink-muted tabular-nums">
                                {chapter.completed}/{chapter.total}
                              </span>
                              <button
                                type="button"
                                onClick={() => selectUpToChapter(idx)}
                                className="rounded-md bg-accent-soft px-2 py-1 text-[11px] font-medium text-accent hover:bg-accent-solid hover:text-white"
                              >
                                Up to here
                              </button>
                            </div>
                          </li>
                        );
                      })}
                    </ul>
                  )}
                </div>
              ) : null}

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
                {isAdding ? "Saving…" : "Save exam"}
              </Button>
            </form>
          </CardContent>
        ) : null}
      </Card>

      {/* Collapsible Upload exam datesheet card */}
      <ExamsUploadCard
        courses={courses}
        hasGeminiKey={hasGeminiKey}
        hasGroqKey={hasGroqKey}
      />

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
              No upcoming exams saved yet. Click &ldquo;Yes, add exam&rdquo;
              above to add one.
            </CardContent>
          </Card>
        ) : (
          <div className="space-y-3">
            {sortedExams.map((exam) => {
              const countdown = getExamCountdown(exam.exam_date, todayStr);
              const linkedCourse = exam.syllabus_course_id
                ? courseById.get(exam.syllabus_course_id)
                : null;
              const scopedProgress = linkedCourse
                ? calculateScopedExamProgress(
                    linkedCourse,
                    exam.covered_chapter_ids,
                  )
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
                      <span className="text-lg leading-none font-bold sm:text-xl">
                        {shortCountdown}
                      </span>
                      <span className="mt-1 text-[10px] leading-none font-medium">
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

                      {linkedCourse && scopedProgress ? (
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
                              {scopedProgress.percent}% (
                              {scopedProgress.completed}/{scopedProgress.total})
                            </span>
                          </div>
                          {scopedProgress.isScoped ? (
                            <p className="text-[11px] text-ink-muted">
                              Syllabus covered:{" "}
                              {scopedProgress.coveredTitles.join(", ")}
                            </p>
                          ) : null}
                          <div
                            role="progressbar"
                            aria-label={`${linkedCourse.course_name} exam progress`}
                            aria-valuemin={0}
                            aria-valuemax={100}
                            aria-valuenow={scopedProgress.percent}
                            className="h-2 w-full overflow-hidden rounded-full bg-surface-muted"
                          >
                            <div
                              className={cn(
                                "h-full rounded-full transition-[width] duration-200",
                                scopedProgress.percent === 100 &&
                                  scopedProgress.total > 0
                                  ? "bg-ok"
                                  : "bg-accent-solid",
                              )}
                              style={{ width: `${scopedProgress.percent}%` }}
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
