"use client";

import { useRef, useState, useTransition } from "react";
import Link from "next/link";
import { AlertTriangle, FileText, Plus, Trash2, Upload, X } from "lucide-react";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input, Label } from "@/components/ui/input";
import {
  extractSyllabusUploadAction,
  saveSyllabusDocumentAction,
} from "@/features/syllabus/actions";
import { computeSyllabusDiff } from "@/features/syllabus/logic";
import type { SyllabusDocumentInput } from "@/features/syllabus/schema";
import type { SyllabusCourse } from "@/features/syllabus/types";

interface SyllabusUploadPanelProps {
  lockedCourseName: string;
  lockedCourseCode: string | null;
  existingCourses: SyllabusCourse[];
  hasGeminiKey: boolean;
  hasGroqKey: boolean;
  onSaved?: () => void;
}

const MAX_FILES = 6;

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function SyllabusUploadPanel({
  lockedCourseName,
  lockedCourseCode,
  existingCourses,
  hasGeminiKey,
  hasGroqKey,
  onSaved,
}: SyllabusUploadPanelProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const inputIdBase = `syl-${lockedCourseCode ?? lockedCourseName}`
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-");

  const [selectedFiles, setSelectedFiles] = useState<File[]>([]);
  const [pastedText, setPastedText] = useState("");
  const [preview, setPreview] = useState<SyllabusDocumentInput | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isExtracting, startExtract] = useTransition();
  const [isSaving, startSave] = useTransition();

  const diff = preview ? computeSyllabusDiff(preview, existingCourses) : null;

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
        if (!duplicate) merged.push(file);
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
    formData.append("lockedCourseName", lockedCourseName);
    if (lockedCourseCode) {
      formData.append("lockedCourseCode", lockedCourseCode);
    }
    for (const file of selectedFiles) {
      formData.append("syllabusFiles", file);
    }
    formData.append("syllabusText", pastedText);

    startExtract(async () => {
      const result = await extractSyllabusUploadAction(formData);
      if (!result.ok) {
        setError(result.error ?? "Could not extract syllabus.");
        return;
      }
      setPreview(result.syllabus ?? null);
      setMessage(result.message ?? "Review the syllabus preview before saving.");
    });
  };

  const updateChapterTitle = (chapterIdx: number, title: string) => {
    setPreview((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        chapters: prev.chapters.map((chapter, idx) =>
          idx === chapterIdx ? { ...chapter, title } : chapter,
        ),
      };
    });
  };

  const removeChapter = (chapterIdx: number) => {
    setPreview((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        chapters: prev.chapters.filter((_, idx) => idx !== chapterIdx),
      };
    });
  };

  const addChapter = () => {
    setPreview((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        chapters: [
          ...prev.chapters,
          { title: "New chapter", subtopics: ["New subtopic"] },
        ],
      };
    });
  };

  const updateSubtopic = (chapterIdx: number, subIdx: number, value: string) => {
    setPreview((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        chapters: prev.chapters.map((chapter, idx) =>
          idx === chapterIdx
            ? {
                ...chapter,
                subtopics: chapter.subtopics.map((sub, sIdx) =>
                  sIdx === subIdx ? value : sub,
                ),
              }
            : chapter,
        ),
      };
    });
  };

  const addSubtopic = (chapterIdx: number) => {
    setPreview((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        chapters: prev.chapters.map((chapter, idx) =>
          idx === chapterIdx
            ? { ...chapter, subtopics: [...chapter.subtopics, ""] }
            : chapter,
        ),
      };
    });
  };

  const removeSubtopic = (chapterIdx: number, subIdx: number) => {
    setPreview((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        chapters: prev.chapters.map((chapter, idx) =>
          idx === chapterIdx
            ? {
                ...chapter,
                subtopics: chapter.subtopics.filter((_, sIdx) => sIdx !== subIdx),
              }
            : chapter,
        ),
      };
    });
  };

  const handleSave = () => {
    if (!preview) return;
    if (
      diff &&
      diff.removedSubtopics.length > 0 &&
      typeof window !== "undefined" &&
      !window.confirm(
        `Update "${lockedCourseName}"? ${diff.removedSubtopics.length} listed subtopic(s) will be removed, and ${diff.keptCompletedCount} completed tick(s) will be kept.`,
      )
    ) {
      return;
    }

    setError(null);
    setMessage(null);
    startSave(async () => {
      const cleaned: SyllabusDocumentInput = {
        course_name: lockedCourseName,
        course_code: lockedCourseCode,
        chapters: preview.chapters.map((chapter) => ({
          ...chapter,
          subtopics: chapter.subtopics
            .map((item) => item.trim())
            .filter(Boolean),
        })),
      };
      const result = await saveSyllabusDocumentAction(
        cleaned,
        diff?.matchedCourseId ?? null,
      );
      if (!result.ok) {
        setError(result.error ?? "Could not save syllabus.");
        return;
      }
      setPreview(null);
      setSelectedFiles([]);
      setPastedText("");
      setMessage(result.message ?? "Syllabus saved.");
      onSaved?.();
    });
  };

  const canExtract =
    hasGeminiKey || hasGroqKey || pastedText.includes("[ ]") || pastedText.includes("[x]");

  return (
    <div className="space-y-4 rounded-xl border border-line bg-canvas/60 p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-sm font-medium text-ink">
          <Upload className="h-4 w-4 text-accent" aria-hidden="true" />
          <span>Upload or paste syllabus for {lockedCourseName}</span>
        </div>
        {hasGeminiKey ? (
          <Badge variant="ok">Gemini ready</Badge>
        ) : hasGroqKey ? (
          <Badge variant="warning">Groq text / Markdown</Badge>
        ) : (
          <Badge variant="neutral">Markdown paste ready</Badge>
        )}
      </div>

      <form onSubmit={handleExtract} className="space-y-3">
        <div className="space-y-1.5">
          <Label htmlFor={`${inputIdBase}-files`} className="text-xs">
            Upload files (up to {MAX_FILES} — PDF, PNG, JPG, WebP, TXT, or MD)
          </Label>
          <Input
            ref={fileInputRef}
            id={`${inputIdBase}-files`}
            name="syllabusFiles"
            type="file"
            multiple
            accept="application/pdf,image/png,image/jpeg,image/webp,text/plain,.md,text/markdown"
            disabled={isExtracting || isSaving}
            onChange={handleFilePick}
          />
          {selectedFiles.length > 0 ? (
            <ul className="space-y-1.5 pt-1">
              {selectedFiles.map((file, index) => (
                <li
                  key={`${file.name}-${file.size}-${file.lastModified}`}
                  className="flex items-center justify-between gap-2 rounded-lg border border-line bg-surface px-3 py-1.5 text-xs"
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
          <Label htmlFor={`${inputIdBase}-text`} className="text-xs">
            Or paste syllabus text / Markdown checklist (## Unit 1, - [ ] Topic)
          </Label>
          <textarea
            id={`${inputIdBase}-text`}
            name="syllabusText"
            rows={4}
            value={pastedText}
            onChange={(event) => setPastedText(event.target.value)}
            placeholder={"## Unit 1\n- [ ] Topic one\n- [ ] Topic two"}
            disabled={isExtracting || isSaving}
            className="flex w-full rounded-lg border border-line-strong bg-surface px-3 py-2 text-xs text-ink placeholder:text-ink-muted/70 focus-visible:border-accent focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-accent/30 disabled:opacity-50"
          />
          {!hasGeminiKey && !hasGroqKey ? (
            <p className="text-xs text-ink-muted">
              Markdown checklists work without an AI key. For PDF/image uploads,
              add your Gemini key in{" "}
              <Link
                href="/settings"
                className="font-medium text-accent underline-offset-2 hover:underline"
              >
                Settings
              </Link>
              .
            </p>
          ) : null}
        </div>

        <div className="flex flex-wrap gap-2">
          <Button
            type="submit"
            size="sm"
            disabled={
              isExtracting ||
              isSaving ||
              (!canExtract && selectedFiles.length === 0 && !pastedText.trim())
            }
          >
            {isExtracting ? "Extracting preview…" : "Extract preview"}
          </Button>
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

      {preview && diff ? (
        <div className="space-y-3 rounded-xl border border-accent/30 bg-surface p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <p className="text-sm font-semibold text-ink">
                Editable preview for {lockedCourseName}
              </p>
              <p className="text-xs text-ink-muted">
                {diff.matchedCourseId
                  ? "Updating existing syllabus (no duplicate created)."
                  : "Saving checklist under this theory course."}
              </p>
            </div>
            <Badge variant={diff.matchedCourseId ? "accent" : "ok"}>
              {diff.matchedCourseId ? "Updating" : "New"}
            </Badge>
          </div>

          {diff.matchedCourseId ? (
            <Alert variant="info" className="text-xs">
              <strong>{diff.keptCompletedCount}</strong> completed tick(s) will
              be kept. <strong>{diff.addedSubtopics.length}</strong> new
              subtopic(s) will be added.
            </Alert>
          ) : null}

          {diff.removedSubtopics.length > 0 ? (
            <Alert variant="warning" className="space-y-2 text-xs">
              <div className="flex items-center gap-2 font-medium text-warning">
                <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>
                  {diff.removedSubtopics.length} existing subtopic(s) will be
                  removed if you save
                </span>
              </div>
              <ul className="list-disc space-y-1 pl-5 text-ink-muted">
                {diff.removedSubtopics.map((item, idx) => (
                  <li key={`${item.chapterTitle}-${item.subtopicTitle}-${idx}`}>
                    <span className="font-medium text-ink">
                      {item.subtopicTitle}
                    </span>{" "}
                    ({item.chapterTitle}
                    {item.wasCompleted ? ", was completed" : ""})
                  </li>
                ))}
              </ul>
            </Alert>
          ) : null}

          <div className="space-y-2.5">
            {preview.chapters.map((chapter, chapterIdx) => (
              <div
                key={chapterIdx}
                className="space-y-2 rounded-lg border border-line bg-canvas/40 p-3"
              >
                <div className="flex items-center gap-2">
                  <Input
                    aria-label={`Chapter ${chapterIdx + 1} title`}
                    value={chapter.title}
                    onChange={(e) =>
                      updateChapterTitle(chapterIdx, e.target.value)
                    }
                    className="h-9 text-sm font-medium"
                  />
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    aria-label={`Remove chapter ${chapterIdx + 1}`}
                    onClick={() => removeChapter(chapterIdx)}
                  >
                    <Trash2
                      className="h-3.5 w-3.5 text-danger"
                      aria-hidden="true"
                    />
                  </Button>
                </div>

                <div className="space-y-1.5 pl-2">
                  {chapter.subtopics.map((sub, subIdx) => (
                    <div key={subIdx} className="flex items-center gap-2">
                      <Input
                        aria-label={`Chapter ${chapterIdx + 1} subtopic ${subIdx + 1}`}
                        value={sub}
                        placeholder="Subtopic title…"
                        onChange={(e) =>
                          updateSubtopic(chapterIdx, subIdx, e.target.value)
                        }
                        className="h-8 text-xs"
                      />
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        aria-label={`Remove subtopic ${subIdx + 1}`}
                        onClick={() => removeSubtopic(chapterIdx, subIdx)}
                      >
                        <X className="h-3.5 w-3.5" aria-hidden="true" />
                      </Button>
                    </div>
                  ))}
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => addSubtopic(chapterIdx)}
                  >
                    <Plus className="h-3 w-3" aria-hidden="true" />
                    <span>Add subtopic</span>
                  </Button>
                </div>
              </div>
            ))}
          </div>

          <div className="flex flex-wrap gap-2">
            <Button type="button" size="sm" disabled={isSaving} onClick={handleSave}>
              {isSaving ? "Saving…" : "Confirm and save syllabus"}
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={isSaving}
              onClick={addChapter}
            >
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Add chapter</span>
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={isSaving}
              onClick={() => setPreview(null)}
            >
              Discard preview
            </Button>
          </div>
        </div>
      ) : null}
    </div>
  );
}
