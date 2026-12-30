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
  extractTimetableUploadAction,
  replaceTimetableEntriesAction,
} from "@/features/timetable/actions";
import { DAY_NAMES, WEEKDAY_ORDER } from "@/features/timetable/logic";
import type { TimetableEntryInput } from "@/features/timetable/schema";

interface TimetableUploadCardProps {
  hasGeminiKey: boolean;
  hasGroqKey: boolean;
  existingCount: number;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  hideHeaderToggle?: boolean;
}

const MAX_FILES = 6;

const EMPTY_ROW: TimetableEntryInput = {
  day_of_week: 1,
  start_time: "09:00",
  end_time: "10:00",
  subject: "",
  course_code: null,
  room: null,
  teacher: null,
  is_lab: false,
};

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function TimetableUploadCard({
  hasGeminiKey,
  hasGroqKey,
  existingCount,
  open,
  onOpenChange,
  hideHeaderToggle = false,
}: TimetableUploadCardProps) {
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
  const [previewRows, setPreviewRows] = useState<TimetableEntryInput[] | null>(
    null,
  );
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
        const duplicate = merged.some(
          (item) =>
            item.name === file.name &&
            item.size === file.size &&
            item.lastModified === file.lastModified,
        );
        if (!duplicate) {
          merged.push(file);
        }
      }
      if (merged.length > MAX_FILES) {
        setError(`You can upload up to ${MAX_FILES} files at once.`);
        return merged.slice(0, MAX_FILES);
      }
      return merged;
    });

    // Reset input so selecting the same file again after removing works cleanly
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  };

  const removeSelectedFile = (index: number) => {
    setSelectedFiles((prev) => prev.filter((_, idx) => idx !== index));
  };

  const handleExtract = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError(null);
    setMessage(null);

    const formData = new FormData();
    for (const file of selectedFiles) {
      formData.append("timetableFiles", file);
    }
    formData.append("timetableText", pastedText);

    startExtract(async () => {
      const result = await extractTimetableUploadAction(formData);
      if (!result.ok) {
        setError(result.error ?? "Could not extract timetable.");
        return;
      }
      setPreviewRows(result.entries ?? []);
      setMessage(
        result.message ?? "Review the extracted rows before saving.",
      );
    });
  };

  const updateRow = <K extends keyof TimetableEntryInput>(
    index: number,
    field: K,
    value: TimetableEntryInput[K],
  ) => {
    setPreviewRows((prev) => {
      if (!prev) return prev;
      return prev.map((row, idx) =>
        idx === index ? { ...row, [field]: value } : row,
      );
    });
  };

  const removeRow = (index: number) => {
    setPreviewRows((prev) => {
      if (!prev) return prev;
      return prev.filter((_, idx) => idx !== index);
    });
  };

  const handleSavePreview = () => {
    if (!previewRows) return;
    if (
      existingCount > 0 &&
      typeof window !== "undefined" &&
      !window.confirm(
        `Replace your ${existingCount} existing timetable classes with these ${previewRows.length} preview rows?`,
      )
    ) {
      return;
    }

    setError(null);
    setMessage(null);
    startSave(async () => {
      const result = await replaceTimetableEntriesAction(previewRows);
      if (!result.ok) {
        setError(result.error ?? "Could not save timetable.");
        return;
      }
      setPreviewRows(null);
      setSelectedFiles([]);
      setPastedText("");
      setMessage(result.message ?? "Timetable saved.");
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
              <CardTitle>Upload timetable</CardTitle>
              {!showPanel ? (
                <p className="text-xs text-[var(--text-muted)]">
                  Add PDF, images, or pasted text when your schedule changes.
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
            Upload up to {MAX_FILES} files together (PDF, PNG, JPG, WebP, or
            TXT, max 5 MB each) using your own API key from{" "}
            <Link
              href="/settings"
              className="font-medium text-accent underline-offset-2 hover:underline"
            >
              Settings
            </Link>
            . Nothing is saved until you confirm the preview below.
          </CardDescription>
        ) : null}
      </CardHeader>

      {showPanel ? (
      <CardContent className="space-y-4">
        {!hasGeminiKey && !hasGroqKey ? (
          <Alert variant="warning">
            No AI API key saved yet. Add your Gemini key (and optional Groq
            backup) in{" "}
            <Link
              href="/settings"
              className="font-medium text-accent underline-offset-2 hover:underline"
            >
              Settings
            </Link>{" "}
            to upload files or paste timetable text.
          </Alert>
        ) : null}

        <form onSubmit={handleExtract} className="space-y-3">
          <div className="space-y-1.5">
            <Label htmlFor="timetable-files">
              Timetable files (select one or multiple)
            </Label>
            <Input
              ref={fileInputRef}
              id="timetable-files"
              name="timetableFiles"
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
                      disabled={isExtracting || isSaving}
                      onClick={() => removeSelectedFile(index)}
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
            <Label htmlFor="timetable-text">
              Or paste timetable text (works with Gemini or Groq)
            </Label>
            <textarea
              id="timetable-text"
              name="timetableText"
              rows={3}
              value={pastedText}
              onChange={(event) => setPastedText(event.target.value)}
              placeholder="Paste rows like: Mon 09:00-10:00 Subject Name Room 101…"
              disabled={isExtracting || isSaving}
              className="flex w-full rounded-lg border border-line-strong bg-surface px-3 py-2 text-sm text-ink placeholder:text-ink-muted/70 focus-visible:border-accent focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-accent/30 disabled:opacity-50"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Button
              type="submit"
              disabled={
                isExtracting || isSaving || (!hasGeminiKey && !hasGroqKey)
              }
            >
              {isExtracting ? "Extracting preview…" : "Extract preview"}
            </Button>
            {selectedFiles.length > 0 ? (
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={isExtracting || isSaving}
                onClick={() => setSelectedFiles([])}
              >
                Clear files
              </Button>
            ) : null}
          </div>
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
              <div>
                <p className="text-sm font-semibold text-ink">
                  Editable preview ({previewRows.length} classes)
                </p>
                <p className="text-xs text-ink-muted">
                  Edit any detail before saving. Saving replaces your current
                  timetable without creating duplicates.
                </p>
              </div>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() =>
                  setPreviewRows((prev) => [...(prev ?? []), { ...EMPTY_ROW }])
                }
              >
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Add row</span>
              </Button>
            </div>

            {previewRows.length === 0 ? (
              <p className="text-sm text-ink-muted">
                No classes in preview. Add a row or try clearer files.
              </p>
            ) : (
              <div className="space-y-2">
                {previewRows.map((row, index) => (
                  <div
                    key={index}
                    className="grid gap-2 rounded-lg border border-line bg-surface p-3 sm:grid-cols-12"
                  >
                    <select
                      aria-label={`Day for row ${index + 1}`}
                      value={row.day_of_week}
                      onChange={(e) =>
                        updateRow(index, "day_of_week", Number(e.target.value))
                      }
                      className="h-9 rounded-md border border-line-strong bg-surface px-2 text-xs text-ink sm:col-span-2"
                    >
                      {WEEKDAY_ORDER.map((day) => (
                        <option key={day} value={day}>
                          {DAY_NAMES[day]}
                        </option>
                      ))}
                    </select>

                    <Input
                      aria-label={`Start time for row ${index + 1}`}
                      type="time"
                      value={row.start_time}
                      onChange={(e) =>
                        updateRow(index, "start_time", e.target.value)
                      }
                      className="h-9 text-xs sm:col-span-2"
                    />

                    <Input
                      aria-label={`End time for row ${index + 1}`}
                      type="time"
                      value={row.end_time}
                      onChange={(e) =>
                        updateRow(index, "end_time", e.target.value)
                      }
                      className="h-9 text-xs sm:col-span-2"
                    />

                    <Input
                      aria-label={`Subject for row ${index + 1}`}
                      placeholder="Subject…"
                      value={row.subject}
                      onChange={(e) =>
                        updateRow(index, "subject", e.target.value)
                      }
                      className="h-9 text-xs sm:col-span-3"
                    />

                    <Input
                      aria-label={`Course code for row ${index + 1}`}
                      placeholder="Code…"
                      value={row.course_code ?? ""}
                      onChange={(e) =>
                        updateRow(
                          index,
                          "course_code",
                          e.target.value.trim() ? e.target.value : null,
                        )
                      }
                      className="h-9 text-xs sm:col-span-3"
                    />

                    <Input
                      aria-label={`Room for row ${index + 1}`}
                      placeholder="Room…"
                      value={row.room ?? ""}
                      onChange={(e) =>
                        updateRow(
                          index,
                          "room",
                          e.target.value.trim() ? e.target.value : null,
                        )
                      }
                      className="h-9 text-xs sm:col-span-3"
                    />

                    <Input
                      aria-label={`Teacher for row ${index + 1}`}
                      placeholder="Teacher…"
                      value={row.teacher ?? ""}
                      onChange={(e) =>
                        updateRow(
                          index,
                          "teacher",
                          e.target.value.trim() ? e.target.value : null,
                        )
                      }
                      className="h-9 text-xs sm:col-span-4"
                    />

                    <label className="flex items-center gap-2 text-xs text-ink sm:col-span-3">
                      <input
                        type="checkbox"
                        checked={row.is_lab}
                        onChange={(e) =>
                          updateRow(index, "is_lab", e.target.checked)
                        }
                        className="h-4 w-4 accent-accent"
                      />
                      <span>Lab session</span>
                    </label>

                    <div className="flex justify-end sm:col-span-2">
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        aria-label={`Remove row ${index + 1}`}
                        onClick={() => removeRow(index)}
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

            <div className="flex flex-wrap gap-2 pt-1">
              <Button
                type="button"
                disabled={isSaving}
                onClick={handleSavePreview}
              >
                {isSaving ? "Saving…" : "Confirm and save timetable"}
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
