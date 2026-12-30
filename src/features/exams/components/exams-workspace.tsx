"use client";

import { useActionState, useState, useTransition } from "react";
import Link from "next/link";
import { CalendarClock, Plus, Trash2, Upload, X } from "lucide-react";
import { useToast } from "@/components/toast-provider";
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
import { getDateStringInTimezone } from "@/features/mails/logic";
import { formatTimeShort } from "@/features/timetable/logic";
import { formatCompactDate } from "@/lib/display-format";
import { getUrgencyTier, URGENCY_BOX_CLASSES } from "@/lib/urgency";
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
  const { showToast } = useToast();
  const [showAddForm, setShowAddForm] = useState(false);
  const [showUpload, setShowUpload] = useState(false);
  const [selectedCourseId, setSelectedCourseId] = useState("");
  const [selectedChapterIds, setSelectedChapterIds] = useState<string[]>([]);
  const [actionError, setActionError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  const [addState, addAction, isAdding] = useActionState(
    async (prev: ExamActionResult, formData: FormData) => {
      const res = await addExamAction(prev, formData);
      if (res.ok) {
        setShowAddForm(false);
        setSelectedCourseId("");
        setSelectedChapterIds([]);
        showToast(res.message ?? "Exam added.", "ok");
      } else if (res.error) {
        showToast(res.error, "error");
      }
      return res;
    },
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
      if (!res.ok) {
        setActionError(res.error ?? "Could not delete exam.");
        showToast(res.error ?? "Could not delete exam.", "error");
        return;
      }
      showToast("Exam deleted.", "ok");
    });
  };

  return (
    <div className="space-y-6">
      {/* Page Header with Actions */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div className="space-y-1">
          <h1 className="type-t2">Exams</h1>
          <p className="type-t4">
            Countdowns linked to syllabus progress.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            aria-expanded={showUpload}
            onClick={() => {
              setShowUpload((prev) => !prev);
              setShowAddForm(false);
            }}
          >
            <Upload className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{showUpload ? "Close upload" : "Upload datesheet"}</span>
          </Button>

          <Button
            type="button"
            size="sm"
            aria-expanded={showAddForm}
            onClick={() => {
              setShowAddForm((prev) => !prev);
              setShowUpload(false);
            }}
          >
            {showAddForm ? (
              <>
                <X className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Close</span>
              </>
            ) : (
              <>
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Add exam</span>
              </>
            )}
          </Button>
        </div>
      </div>

      {scopeMigrationMissing ? (
        <Alert variant="warning">
          Run{" "}
          <code translate="no" className="font-mono text-[var(--text-primary)]">
            supabase/migrations/0012_exam_scope.sql
          </code>{" "}
          to save chapter-level exam scope.
        </Alert>
      ) : null}

      {/* Add Exam Form (opened from header button) */}
      {showAddForm ? (
        <Card>
          <CardHeader className="pb-3">
            <CardTitle>Add exam</CardTitle>
            <CardDescription>
              Pick a theory course from{" "}
              <Link
                href="/syllabus"
                className="font-medium text-[var(--accent)] underline-offset-2 hover:underline"
              >
                Syllabus
              </Link>
              , choose the date, and mark which chapters are covered.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {courses.length === 0 ? (
              <Alert variant="info">
                Upload a course syllabus in{" "}
                <Link
                  href="/syllabus"
                  className="font-medium text-[var(--accent)] underline-offset-2 hover:underline"
                >
                  Syllabus
                </Link>{" "}
                first to scope exam chapters.
              </Alert>
            ) : null}

            <form action={addAction} className="space-y-4">
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label htmlFor="exam-course">1. Theory course</Label>
                  <select
                    id="exam-course"
                    name="syllabus_course_id"
                    value={selectedCourseId}
                    onChange={(event) => handleCourseChange(event.target.value)}
                    required
                    disabled={isAdding || courses.length === 0}
                    className="flex h-9 w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)]/60 px-3 text-[13px] text-[var(--text-primary)]"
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
                  <Label htmlFor="exam-date">2. Exam date</Label>
                  <Input
                    id="exam-date"
                    name="exam_date"
                    type="date"
                    required
                    disabled={isAdding}
                  />
                </div>
              </div>

              {selectedCourse ? (
                <div className="space-y-2.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)]/40 p-3.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="text-xs font-semibold text-[var(--text-primary)]">
                      3. Chapters covered
                    </p>
                    <span className="type-t6 text-[11px] text-[var(--text-muted)]">
                      {selectedChapterIds.length === 0
                        ? "All chapters"
                        : `${selectedChapterIds.length}/${selectedCourse.chapters.length} selected`}
                    </span>
                  </div>

                  {selectedCourse.chapters.length === 0 ? (
                    <p className="text-xs text-[var(--text-muted)]">
                      No chapters uploaded yet.
                    </p>
                  ) : (
                    <ul className="space-y-1.5">
                      {selectedCourse.chapters.map((chapter, idx) => {
                        const checked = selectedChapterIds.includes(chapter.id);
                        return (
                          <li
                            key={chapter.id}
                            className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-2 text-xs"
                          >
                            <label className="flex min-w-0 flex-1 cursor-pointer items-center gap-2.5">
                              <input
                                type="checkbox"
                                name="covered_chapter_ids"
                                value={chapter.id}
                                checked={checked}
                                onChange={() => toggleChapter(chapter.id)}
                                className="h-3.5 w-3.5 shrink-0 accent-[var(--accent)]"
                              />
                              <span className="min-w-0 break-words font-medium text-[var(--text-primary)]">
                                {chapter.title}
                              </span>
                            </label>
                            <div className="flex shrink-0 items-center gap-2">
                              <span className="type-t6 text-[11px] text-[var(--text-muted)]">
                                {chapter.completed}/{chapter.total}
                              </span>
                              <button
                                type="button"
                                onClick={() => selectUpToChapter(idx)}
                                className="rounded-md border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-2 py-0.5 text-[11px] font-medium text-[var(--text-primary)] hover:border-[var(--border-hover)]"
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
                <p role="alert" className="text-xs text-rose-600 dark:text-rose-400">
                  {addState.error}
                </p>
              ) : null}

              <div className="flex gap-2">
                <Button type="submit" disabled={isAdding || courses.length === 0}>
                  {isAdding ? "Saving…" : "Save exam"}
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setShowAddForm(false)}
                >
                  Cancel
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      ) : null}

      {/* Upload Datesheet Panel (opened from header button) */}
      <ExamsUploadCard
        courses={courses}
        hasGeminiKey={hasGeminiKey}
        hasGroqKey={hasGroqKey}
        open={showUpload}
        onOpenChange={setShowUpload}
        hideHeaderToggle
      />

      {actionError ? (
        <Alert variant="error">
          <p aria-live="polite">{actionError}</p>
        </Alert>
      ) : null}

      {/* Unified Empty State vs Countdown Cards */}
      {sortedExams.length === 0 ? (
        <Card>
          <CardContent className="flex flex-col items-center justify-center gap-3 px-6 py-16 text-center">
            <span className="flex h-11 w-11 items-center justify-center rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-muted)]">
              <CalendarClock className="h-5 w-5" aria-hidden="true" />
            </span>
            <div className="space-y-1">
              <p className="type-t3">No upcoming exams</p>
              <p className="type-t4">
                Add an exam manually or upload your datesheet.
              </p>
            </div>
          </CardContent>
        </Card>
      ) : (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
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

            const isPassed = countdown.status === "passed";
            const shortCountdown = isPassed
              ? "Done"
              : countdown.daysLeft === 0
                ? "0d"
                : `${countdown.daysLeft}d`;
            const tier = isPassed
              ? "neutral"
              : getUrgencyTier(countdown.daysLeft);

            return (
              <Card
                key={exam.id}
                className={cn("group", isPassed && "opacity-60")}
              >
                <CardContent className="flex items-start gap-4 p-5">
                  {/* T1 Hero Countdown Block */}
                  <div
                    className={cn(
                      "flex h-16 w-20 shrink-0 flex-col items-center justify-center rounded-xl border text-center",
                      URGENCY_BOX_CLASSES[tier],
                    )}
                  >
                    <span className="font-mono text-2xl leading-none font-bold tracking-[-0.03em] tabular-nums">
                      {shortCountdown}
                    </span>
                    <span className="mt-1 font-mono text-[10px] leading-none font-medium uppercase opacity-80">
                      {isPassed
                        ? "passed"
                        : countdown.daysLeft === 0
                          ? "today"
                          : "left"}
                    </span>
                  </div>

                  <div className="min-w-0 flex-1 space-y-2.5">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0 space-y-1">
                        <p className="type-t3 break-words text-base">
                          {exam.title}
                        </p>
                        <div className="type-t6 flex flex-wrap gap-x-3 gap-y-1 text-[11px] text-[var(--text-muted)]">
                          <span>{formatCompactDate(exam.exam_date)}</span>
                          {exam.exam_time ? (
                            <span>{formatTimeShort(exam.exam_time)}</span>
                          ) : null}
                          {exam.room ? <span>Room {exam.room}</span> : null}
                        </div>
                      </div>

                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        disabled={isPending}
                        aria-label={`Delete exam ${exam.title}`}
                        onClick={() => handleDelete(exam)}
                        className="hover-reveal-action shrink-0 text-[var(--text-muted)] hover:text-rose-600 dark:hover:text-rose-400"
                      >
                        <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                      </Button>
                    </div>

                    {linkedCourse && scopedProgress ? (
                      <div className="space-y-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)]/40 p-3">
                        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                          <Link
                            href="/syllabus"
                            className="font-medium text-[var(--accent)] hover:underline"
                          >
                            {linkedCourse.course_name}
                            {linkedCourse.course_code ? (
                              <Badge variant="neutral" className="ml-1.5" translate="no">
                                {linkedCourse.course_code}
                              </Badge>
                            ) : null}
                          </Link>
                          <span className="type-t6 text-[11px] text-[var(--text-primary)]">
                            {scopedProgress.percent}% ({scopedProgress.completed}/
                            {scopedProgress.total})
                          </span>
                        </div>
                        {scopedProgress.isScoped ? (
                          <p className="text-[11px] text-[var(--text-muted)]">
                            Scope: {scopedProgress.coveredTitles.join(", ")}
                          </p>
                        ) : null}
                        <div
                          role="progressbar"
                          aria-label={`${linkedCourse.course_name} exam progress`}
                          aria-valuemin={0}
                          aria-valuemax={100}
                          aria-valuenow={scopedProgress.percent}
                          className="h-1.5 w-full overflow-hidden rounded-full bg-[var(--bg-elevated)]"
                        >
                          <div
                            className={cn(
                              "h-full rounded-full transition-[width] duration-300",
                              scopedProgress.percent === 100 &&
                                scopedProgress.total > 0
                                ? "bg-emerald-500"
                                : "bg-[var(--accent)]",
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
    </div>
  );
}
