"use client";

import { useState, useTransition } from "react";
import { Check, CheckCircle2, ChevronDown, Copy, Trash2, Upload } from "lucide-react";
import { useToast } from "@/components/toast-provider";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  deleteSyllabusCourseAction,
  toggleChapterSubtopicsAction,
  toggleSubtopicAction,
} from "@/features/syllabus/actions";
import { SyllabusUploadPanel } from "@/features/syllabus/components/syllabus-upload-card";
import {
  calculateCourseProgress,
  calculateProgress,
  formatCourseAsMarkdown,
  isChapterCompleted,
} from "@/features/syllabus/logic";
import type { SyllabusCourse } from "@/features/syllabus/types";

interface CourseSyllabusCardProps {
  courseName: string;
  courseCode: string | null;
  savedCourse: SyllabusCourse | null;
  allSavedCourses: SyllabusCourse[];
  hasGeminiKey: boolean;
  hasGroqKey: boolean;
}

function ProgressBar({ percent, label }: { percent: number; label: string }) {
  return (
    <div
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={percent}
      className="h-1.5 w-full overflow-hidden rounded-full bg-[var(--bg-elevated)]"
    >
      <div
        className={`h-full rounded-full transition-[width] duration-300 ${
          percent === 100 ? "bg-emerald-500" : "bg-[var(--accent)]"
        }`}
        style={{ width: `${percent}%` }}
      />
    </div>
  );
}

export function CourseSyllabusCard({
  courseName,
  courseCode,
  savedCourse,
  allSavedCourses,
  hasGeminiKey,
  hasGroqKey,
}: CourseSyllabusCardProps) {
  const { showToast } = useToast();
  const [showUpload, setShowUpload] = useState(false);
  const [copied, setCopied] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  const progress = savedCourse
    ? calculateCourseProgress(savedCourse)
    : { completed: 0, total: 0, percent: 0 };

  const handleToggleSubtopic = (subtopicId: string, nextChecked: boolean) => {
    setActionError(null);
    setBusyId(subtopicId);
    startTransition(async () => {
      const res = await toggleSubtopicAction(subtopicId, nextChecked);
      setBusyId(null);
      if (!res.ok) {
        setActionError(res.error ?? "Could not update subtopic.");
        showToast(res.error ?? "Could not update subtopic.", "error");
      }
    });
  };

  const handleToggleChapter = (chapterId: string, nextChecked: boolean) => {
    setActionError(null);
    setBusyId(chapterId);
    startTransition(async () => {
      const res = await toggleChapterSubtopicsAction(chapterId, nextChecked);
      setBusyId(null);
      if (!res.ok) {
        setActionError(res.error ?? "Could not update chapter.");
        showToast(res.error ?? "Could not update chapter.", "error");
      } else {
        showToast(nextChecked ? "Chapter completed." : "Chapter reopened.", "ok");
      }
    });
  };

  const handleDelete = () => {
    if (!savedCourse) return;
    if (
      typeof window !== "undefined" &&
      !window.confirm(`Clear the syllabus and progress for "${courseName}"?`)
    ) {
      return;
    }
    setActionError(null);
    startTransition(async () => {
      const res = await deleteSyllabusCourseAction(savedCourse.id);
      if (!res.ok) {
        setActionError(res.error ?? "Could not delete syllabus.");
        showToast(res.error ?? "Could not delete syllabus.", "error");
        return;
      }
      showToast(`Cleared syllabus for ${courseName}.`, "ok");
    });
  };

  const handleCopyMarkdown = async () => {
    if (!savedCourse) return;
    try {
      await navigator.clipboard.writeText(formatCourseAsMarkdown(savedCourse));
      setCopied(true);
      showToast("Copied syllabus Markdown.", "ok");
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setActionError("Could not copy Markdown automatically.");
      showToast("Could not copy Markdown.", "error");
    }
  };

  return (
    <Card className="group">
      <CardHeader className="space-y-3 pb-4">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0 space-y-1.5">
            <div className="flex flex-wrap items-center gap-1.5">
              {courseCode ? (
                <Badge variant="neutral" translate="no">
                  {courseCode}
                </Badge>
              ) : null}
              {savedCourse && progress.total > 0 && progress.percent === 100 ? (
                <Badge variant="ok">Done</Badge>
              ) : null}
            </div>
            <CardTitle className="break-words text-[15px] leading-snug">
              {courseName}
            </CardTitle>
            <p className="type-t6 text-[11px] text-[var(--text-muted)]">
              {savedCourse
                ? `${progress.completed}/${progress.total} subtopics · ${progress.percent}%`
                : "Not uploaded yet"}
            </p>
          </div>

          <div className="flex shrink-0 items-center gap-1">
            {savedCourse ? (
              <>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  onClick={() => void handleCopyMarkdown()}
                  aria-label={`Copy ${courseName} syllabus as Markdown`}
                  title="Copy as Markdown"
                >
                  {copied ? (
                    <Check
                      className="h-3.5 w-3.5 text-emerald-500"
                      aria-hidden="true"
                    />
                  ) : (
                    <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                  )}
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  disabled={isPending}
                  aria-label={`Clear ${courseName} syllabus`}
                  onClick={handleDelete}
                  className="hover-reveal-action text-[var(--text-muted)] hover:text-rose-600 dark:hover:text-rose-400"
                >
                  <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                </Button>
              </>
            ) : null}
          </div>
        </div>

        <ProgressBar
          percent={progress.percent}
          label={`${courseName} overall progress`}
        />

        <div>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => setShowUpload((prev) => !prev)}
          >
            <Upload className="h-3.5 w-3.5" aria-hidden="true" />
            <span>
              {showUpload
                ? "Hide upload"
                : savedCourse
                  ? "Re-upload"
                  : "Upload syllabus"}
            </span>
          </Button>
        </div>
      </CardHeader>

      {actionError || showUpload || (savedCourse && savedCourse.chapters.length > 0) ? (
        <CardContent className="space-y-3 pt-0">
          {actionError ? (
            <Alert variant="error">
              <p aria-live="polite">{actionError}</p>
            </Alert>
          ) : null}

          {showUpload ? (
            <SyllabusUploadPanel
              lockedCourseName={courseName}
              lockedCourseCode={courseCode}
              existingCourses={allSavedCourses}
              hasGeminiKey={hasGeminiKey}
              hasGroqKey={hasGroqKey}
              onSaved={() => {
                setShowUpload(false);
                showToast(`Saved syllabus for ${courseName}.`, "ok");
              }}
            />
          ) : null}

          {savedCourse && savedCourse.chapters.length > 0 ? (
            <div className="space-y-2">
              {savedCourse.chapters.map((chapter) => {
                const chapterDone = isChapterCompleted(chapter);
                const doneCount = chapter.subtopics.filter(
                  (item) => item.is_completed,
                ).length;
                const chProgress = calculateProgress(
                  doneCount,
                  chapter.subtopics.length,
                );

                return (
                  <details
                    key={chapter.id}
                    className="group/ch rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)]/40"
                  >
                    <summary className="flex cursor-pointer list-none items-center justify-between gap-2.5 px-3 py-2 text-[13px] font-medium text-[var(--text-primary)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]">
                      <div className="flex min-w-0 items-center gap-2">
                        <input
                          type="checkbox"
                          checked={chapterDone}
                          disabled={
                            busyId === chapter.id || chapter.subtopics.length === 0
                          }
                          aria-label={`Mark all subtopics in ${chapter.title} as ${chapterDone ? "incomplete" : "complete"}`}
                          onClick={(event) => event.stopPropagation()}
                          onChange={(event) =>
                            handleToggleChapter(chapter.id, event.target.checked)
                          }
                          className="h-3.5 w-3.5 shrink-0 accent-[var(--accent)]"
                        />
                        <span
                          className={
                            chapterDone
                              ? "min-w-0 truncate text-emerald-600 line-through dark:text-emerald-400"
                              : "min-w-0 truncate text-[var(--text-primary)]"
                          }
                        >
                          {chapter.title}
                        </span>
                        {chapterDone ? (
                          <CheckCircle2
                            className="h-3.5 w-3.5 shrink-0 text-emerald-500"
                            aria-label="Chapter completed"
                          />
                        ) : null}
                      </div>

                      <span className="flex shrink-0 items-center gap-1.5 font-mono text-[11px] text-[var(--text-muted)] tabular-nums">
                        <span>
                          {chProgress.completed}/{chProgress.total}
                        </span>
                        <ChevronDown
                          className="h-3.5 w-3.5 transition-transform group-open/ch:rotate-180"
                          aria-hidden="true"
                        />
                      </span>
                    </summary>

                    <div className="space-y-1 border-t border-[var(--border-subtle)] px-3 py-2 pl-8">
                      {chapter.subtopics.length === 0 ? (
                        <p className="text-xs text-[var(--text-muted)]">
                          No subtopics listed.
                        </p>
                      ) : (
                        chapter.subtopics.map((sub) => (
                          <label
                            key={sub.id}
                            className="flex cursor-pointer items-start gap-2 rounded-md px-1.5 py-1 text-xs hover:bg-[var(--bg-surface)]"
                          >
                            <input
                              type="checkbox"
                              checked={sub.is_completed}
                              disabled={busyId === sub.id || busyId === chapter.id}
                              onChange={(event) =>
                                handleToggleSubtopic(sub.id, event.target.checked)
                              }
                              className="mt-0.5 h-3.5 w-3.5 shrink-0 accent-[var(--accent)]"
                            />
                            <span
                              className={
                                sub.is_completed
                                  ? "break-words text-[var(--text-muted)] line-through"
                                  : "break-words text-[var(--text-secondary)]"
                              }
                            >
                              {sub.title}
                            </span>
                          </label>
                        ))
                      )}
                    </div>
                  </details>
                );
              })}
            </div>
          ) : null}
        </CardContent>
      ) : null}
    </Card>
  );
}
