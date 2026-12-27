"use client";

import { useState, useTransition } from "react";
import { Check, CheckCircle2, ChevronDown, Copy, Trash2, Upload } from "lucide-react";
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
      className="h-2 w-full overflow-hidden rounded-full bg-surface-muted"
    >
      <div
        className="h-full rounded-full bg-accent transition-[width] duration-200"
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
      }
    });
  };

  const handleDelete = () => {
    if (!savedCourse) return;
    if (
      typeof window !== "undefined" &&
      !window.confirm(
        `Clear the syllabus and progress for "${courseName}"?`,
      )
    ) {
      return;
    }
    setActionError(null);
    startTransition(async () => {
      const res = await deleteSyllabusCourseAction(savedCourse.id);
      if (!res.ok) {
        setActionError(res.error ?? "Could not delete syllabus.");
      }
    });
  };

  const handleCopyMarkdown = async () => {
    if (!savedCourse) return;
    try {
      await navigator.clipboard.writeText(formatCourseAsMarkdown(savedCourse));
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setActionError("Could not copy Markdown automatically.");
    }
  };

  return (
    <Card>
      <CardHeader className="space-y-3 pb-3">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0 space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <CardTitle className="break-words text-lg">{courseName}</CardTitle>
              {courseCode ? (
                <Badge variant="neutral" translate="no">
                  {courseCode}
                </Badge>
              ) : null}
              {savedCourse && progress.total > 0 && progress.percent === 100 ? (
                <Badge variant="ok">Completed</Badge>
              ) : null}
            </div>
            <p className="text-xs text-ink-muted tabular-nums">
              {savedCourse
                ? `${progress.completed} of ${progress.total} subtopics completed (${progress.percent}%)`
                : "No syllabus uploaded yet"}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <Button
              type="button"
              variant={showUpload ? "outline" : savedCourse ? "outline" : "default"}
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

            {savedCourse ? (
              <>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => void handleCopyMarkdown()}
                  aria-label={`Copy ${courseName} syllabus as Markdown`}
                >
                  {copied ? (
                    <Check className="h-3.5 w-3.5 text-ok" aria-hidden="true" />
                  ) : (
                    <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                  )}
                  <span>{copied ? "Copied" : "Markdown"}</span>
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  disabled={isPending}
                  aria-label={`Clear ${courseName} syllabus`}
                  onClick={handleDelete}
                >
                  <Trash2
                    className="h-4 w-4 text-ink-muted hover:text-danger"
                    aria-hidden="true"
                  />
                </Button>
              </>
            ) : null}
          </div>
        </div>

        <ProgressBar
          percent={progress.percent}
          label={`${courseName} overall progress`}
        />
      </CardHeader>

      <CardContent className="space-y-3">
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
            onSaved={() => setShowUpload(false)}
          />
        ) : null}

        {savedCourse && savedCourse.chapters.length > 0 ? (
          <div className="space-y-2.5">
            {savedCourse.chapters.map((chapter, chapterIdx) => {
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
                  open={chapterIdx === 0 && !chapterDone}
                  className="group rounded-lg border border-line bg-canvas/40"
                >
                  <summary className="flex cursor-pointer list-none items-center justify-between gap-3 px-3.5 py-2.5 text-sm font-medium text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent">
                    <div className="flex min-w-0 items-center gap-2.5">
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
                        className="h-4 w-4 shrink-0 accent-accent"
                      />
                      <span
                        className={
                          chapterDone
                            ? "min-w-0 break-words text-ok line-through"
                            : "min-w-0 break-words text-ink"
                        }
                      >
                        {chapter.title}
                      </span>
                      {chapterDone ? (
                        <CheckCircle2
                          className="h-4 w-4 shrink-0 text-ok"
                          aria-label="Chapter completed"
                        />
                      ) : null}
                    </div>

                    <span className="flex shrink-0 items-center gap-2 text-xs text-ink-muted tabular-nums">
                      <span>
                        {chProgress.completed}/{chProgress.total}
                      </span>
                      <ChevronDown
                        className="h-4 w-4 transition-transform group-open:rotate-180"
                        aria-hidden="true"
                      />
                    </span>
                  </summary>

                  <div className="space-y-1 border-t border-line px-3.5 py-2.5 pl-9">
                    {chapter.subtopics.length === 0 ? (
                      <p className="text-xs text-ink-muted">
                        No subtopics listed under this chapter.
                      </p>
                    ) : (
                      chapter.subtopics.map((sub) => (
                        <label
                          key={sub.id}
                          className="flex cursor-pointer items-start gap-2.5 rounded-md px-1.5 py-1.5 text-sm hover:bg-surface"
                        >
                          <input
                            type="checkbox"
                            checked={sub.is_completed}
                            disabled={busyId === sub.id || busyId === chapter.id}
                            onChange={(event) =>
                              handleToggleSubtopic(sub.id, event.target.checked)
                            }
                            className="mt-0.5 h-4 w-4 shrink-0 accent-accent"
                          />
                          <span
                            className={
                              sub.is_completed
                                ? "break-words text-ink-muted line-through"
                                : "break-words text-ink"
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
    </Card>
  );
}
