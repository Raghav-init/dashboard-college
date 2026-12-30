"use client";

import { useRef, useState, useTransition } from "react";
import Link from "next/link";
import { FileText, Plus, Trash2, Upload, X } from "lucide-react";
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
  extractExamsUploadAction,
  saveExtractedExamsAction,
} from "@/features/exams/actions";
import type { ExamInput } from "@/features/exams/schema";
import type { ExamCourseOption } from "@/features/exams/types";

interface ExamsUploadCardProps {
  courses: ExamCourseOption[];
  hasGeminiKey: boolean;
  hasGroqKey: boolean;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  hideHeaderToggle?: boolean;
}

const MAX_FILES = 6;

const EMPTY_EXAM: ExamInput = {
  title: "",
  exam_date: "",
  exam_time: null,
  room: null,
  syllabus_course_id: null,
  covered_chapter_ids: [],
};

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function ExamsUploadCard({
  courses,
  hasGeminiKey,
  hasGroqKey,
  open,
  onOpenChange,
  hideHeaderToggle = false,
}: ExamsUploadCardProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [internalOpen, setInternalOpen] = useState(false);
  const isOpen = open ?? internalOpen;
  const setIsOpen = (next: boolean | ((prev: boolean) => boolean)) => {
    const resolved = typeof next === "function" ? next(isOpen) : next;
    setInternalOpen(resolved);
    onOpenChange?.(resolved);
  };
  const [selectedFiles, setSelectedFiles] = useState<File[]>([]);
  const [pastedText, setPastedText] = useState("");
  const [instructions, setInstructions] = useState("");
  const [previewRows, setPreviewRows] = useState<ExamInput[] | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isExtracting, startExtract] = useTransition();
  const [isSaving, startSave] = useTransition();

  const handleFilePick = (event: React.ChangeEvent<HTMLInputElement>) => {
    const picked = Array.from(event.target.files ?? []);
    if (picked.length === 0) return;

    setError(null);
    setSelectedFiles((prev) => {
      const merged = [...prev];
      for (const file of picked) {
        const dup = merged.some(
          (item) =>
            item.name === file.name &&
            item.size === file.size &&
            item.lastModified === file.lastModified,
        );
        if (!dup) merged.push(file);
      }
      if (merged.length > MAX_FILES) {
        setError(`You can upload up to ${MAX_FILES} files at once.`);
        return merged.slice(0, MAX_FILES);
      }
      return merged;
    });
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  const handleExtract = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError(null);
    setMessage(null);

    const formData = new FormData();
    for (const file of selectedFiles) {
      formData.append("examFiles", file);
    }
    formData.append("examText", pastedText);
    formData.append("examInstructions", instructions);

    startExtract(async () => {
      const res = await extractExamsUploadAction(formData);
      if (!res.ok) {
        setError(res.error ?? "Could not extract exam schedule.");
        return;
      }
      setPreviewRows(res.exams ?? []);
      setMessage(res.message ?? "Review the extracted exams before saving.");
    });
  };

  const updateRow = <K extends keyof ExamInput>(
    index: number,
    field: K,
    value: ExamInput[K],
  ) => {
    setPreviewRows((prev) =>
      prev
        ? prev.map((row, idx) =>
            idx === index ? { ...row, [field]: value } : row,
          )
        : prev,
    );
  };

  const handleSave = () => {
    if (!previewRows || previewRows.length === 0) return;
    setError(null);
    setMessage(null);

    startSave(async () => {
      const res = await saveExtractedExamsAction(previewRows);
      if (!res.ok) {
        setError(res.error ?? "Could not save exams.");
        return;
      }
      setPreviewRows(null);
      setSelectedFiles([]);
      setPastedText("");
      setInstructions("");
      setMessage(res.message ?? "Exams saved.");
    });
  };

  const showPanel = isOpen || previewRows !== null;

  if (hideHeaderToggle && !showPanel) {
    return null;
  }

  return (
    <Card>
      <CardHeader className={showPanel ? "pb-3" : "p-4 sm:p-5"}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex min-w-0 items-center gap-2.5">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[var(--accent-soft)] text-[var(--accent)]">
              <Upload className="h-4 w-4" aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <CardTitle>Upload exam datesheet</CardTitle>
              {!showPanel ? (
                <p className="text-xs text-[var(--text-muted)]">
                  Extract upcoming exam dates from PDF, images, or text.
                </p>
              ) : null}
            </div>
          </div>
          <div className="flex shrink-0 flex-wrap items-center gap-2">
            {showPanel ? (
              hasGeminiKey ? (
                <Badge variant="ok">Gemini ready</Badge>
              ) : hasGroqKey ? (
                <Badge variant="warning">Groq text-only</Badge>
              ) : (
                <Badge variant="neutral">No AI key saved</Badge>
              )
            ) : null}
            <Button
              type="button"
              variant="outline"
              size="sm"
              aria-expanded={showPanel}
              onClick={() => setIsOpen((prev) => !prev)}
            >
              {showPanel ? (
                <>
                  <X className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Close</span>
                </>
              ) : (
                <>
                  <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Upload</span>
                </>
              )}
            </Button>
          </div>
        </div>
        {showPanel ? (
          <CardDescription>
            Upload up to {MAX_FILES} files (PDF, PNG, JPG, WebP, or TXT) or
            paste your datesheet with optional instructions. Files are discarded
            right after extraction.
          </CardDescription>
        ) : null}
      </CardHeader>

      {showPanel ? (
      <CardContent className="space-y-4">
        {!hasGeminiKey && !hasGroqKey ? (
          <Alert variant="warning">
            Add your Gemini key (and optional Groq backup) in{" "}
            <Link
              href="/settings"
              className="font-medium text-accent underline-offset-2 hover:underline"
            >
              Settings
            </Link>{" "}
            to extract exam dates automatically, or add exams manually below.
          </Alert>
        ) : null}

        <form onSubmit={handleExtract} className="space-y-3">
          <div className="space-y-1.5">
            <Label htmlFor="exam-files">
              Datesheet files (select one or multiple)
            </Label>
            <Input
              ref={fileInputRef}
              id="exam-files"
              name="examFiles"
              type="file"
              multiple
              accept="application/pdf,image/png,image/jpeg,image/webp,text/plain"
              disabled={isExtracting || isSaving}
              onChange={handleFilePick}
            />
            {selectedFiles.length > 0 ? (
              <ul className="space-y-1.5 pt-1">
                {selectedFiles.map((file, index) => (
                  <li
                    key={`${file.name}-${file.size}-${file.lastModified}`}
                    className="flex items-center justify-between gap-2 rounded-lg border border-line bg-canvas/50 px-3 py-1.5 text-xs"
                  >
                    <span className="flex min-w-0 items-center gap-2">
                      <FileText
                        className="h-3.5 w-3.5 shrink-0 text-accent"
                        aria-hidden="true"
                      />
                      <span className="truncate font-medium text-ink">
                        {file.name}
                      </span>
                      <span className="shrink-0 text-ink-muted tabular-nums">
                        {formatBytes(file.size)}
                      </span>
                    </span>
                    <button
                      type="button"
                      aria-label={`Remove ${file.name}`}
                      onClick={() =>
                        setSelectedFiles((prev) =>
                          prev.filter((_, idx) => idx !== index),
                        )
                      }
                      className="rounded p-1 text-ink-muted hover:bg-surface-muted hover:text-danger"
                    >
                      <X className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  </li>
                ))}
              </ul>
            ) : null}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="exam-instructions">
              Instructions for AI (optional)
            </Label>
            <Input
              id="exam-instructions"
              value={instructions}
              onChange={(event) => setInstructions(event.target.value)}
              placeholder="e.g. Only extract theory exams for semester 4, skip lab exams…"
              disabled={isExtracting || isSaving}
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="exam-text">
              Or paste datesheet text (works with Gemini or Groq)
            </Label>
            <textarea
              id="exam-text"
              rows={3}
              value={pastedText}
              onChange={(event) => setPastedText(event.target.value)}
              placeholder="Paste exam dates, subjects, times, and rooms…"
              disabled={isExtracting || isSaving}
              className="flex w-full rounded-lg border border-line-strong bg-surface px-3 py-2 text-xs text-ink placeholder:text-ink-muted/70 focus-visible:border-accent focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-accent/30 disabled:opacity-50"
            />
          </div>

          <Button
            type="submit"
            disabled={isExtracting || isSaving || (!hasGeminiKey && !hasGroqKey)}
          >
            {isExtracting ? "Extracting preview…" : "Extract exam preview"}
          </Button>
        </form>

        {error ? (
          <Alert variant="error">
            <p aria-live="polite">{error}</p>
          </Alert>
        ) : null}
        {message ? (
          <Alert variant="ok">
            <p aria-live="polite">{message}</p>
          </Alert>
        ) : null}

        {previewRows !== null ? (
          <div className="space-y-3 rounded-xl border border-accent/30 bg-accent-soft/30 p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-sm font-semibold text-ink">
                Editable preview ({previewRows.length} exams)
              </p>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() =>
                  setPreviewRows((prev) => [...(prev ?? []), { ...EMPTY_EXAM }])
                }
              >
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Add row</span>
              </Button>
            </div>

            {previewRows.length === 0 ? (
              <p className="text-xs text-ink-muted">
                No exams extracted. Add a row or try clearer files.
              </p>
            ) : (
              <div className="space-y-2">
                {previewRows.map((row, index) => (
                  <div
                    key={index}
                    className="grid gap-2 rounded-lg border border-line bg-surface p-3 sm:grid-cols-12"
                  >
                    <Input
                      aria-label={`Title for exam row ${index + 1}`}
                      placeholder="Exam title…"
                      value={row.title}
                      onChange={(e) =>
                        updateRow(index, "title", e.target.value)
                      }
                      className="h-9 text-xs sm:col-span-4"
                    />
                    <Input
                      aria-label={`Date for exam row ${index + 1}`}
                      type="date"
                      value={row.exam_date}
                      onChange={(e) =>
                        updateRow(index, "exam_date", e.target.value)
                      }
                      className="h-9 text-xs sm:col-span-3"
                    />
                    <Input
                      aria-label={`Time for exam row ${index + 1}`}
                      type="time"
                      value={row.exam_time ?? ""}
                      onChange={(e) =>
                        updateRow(index, "exam_time", e.target.value || null)
                      }
                      className="h-9 text-xs sm:col-span-2"
                    />
                    <Input
                      aria-label={`Room for exam row ${index + 1}`}
                      placeholder="Room…"
                      value={row.room ?? ""}
                      onChange={(e) =>
                        updateRow(index, "room", e.target.value || null)
                      }
                      className="h-9 text-xs sm:col-span-3"
                    />
                    <select
                      aria-label={`Linked course for exam row ${index + 1}`}
                      value={row.syllabus_course_id ?? ""}
                      onChange={(e) =>
                        updateRow(
                          index,
                          "syllabus_course_id",
                          e.target.value || null,
                        )
                      }
                      className="h-9 rounded-md border border-line-strong bg-surface px-2 text-xs text-ink sm:col-span-10"
                    >
                      <option value="">No linked syllabus course</option>
                      {courses.map((course) => (
                        <option key={course.id} value={course.id}>
                          {course.course_code
                            ? `${course.course_name} (${course.course_code})`
                            : course.course_name}
                        </option>
                      ))}
                    </select>
                    <div className="flex justify-end sm:col-span-2">
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        aria-label={`Remove exam row ${index + 1}`}
                        onClick={() =>
                          setPreviewRows((prev) =>
                            prev ? prev.filter((_, idx) => idx !== index) : prev,
                          )
                        }
                      >
                        <Trash2
                          className="h-3.5 w-3.5 text-danger"
                          aria-hidden="true"
                        />
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            )}

            <div className="flex flex-wrap gap-2">
              <Button
                type="button"
                disabled={isSaving || previewRows.length === 0}
                onClick={handleSave}
              >
                {isSaving ? "Saving…" : "Confirm and save exams"}
              </Button>
              <Button
                type="button"
                variant="outline"
                disabled={isSaving}
                onClick={() => setPreviewRows(null)}
              >
                Discard preview
              </Button>
            </div>
          </div>
        ) : null}
      </CardContent>
      ) : null}
    </Card>
  );
}
