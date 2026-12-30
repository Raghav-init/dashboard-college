"use client";

import Link from "next/link";
import { Info } from "lucide-react";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { CourseSyllabusCard } from "@/features/syllabus/components/course-syllabus-card";
import {
  calculateOverallProgress,
  findMatchingCourse,
} from "@/features/syllabus/logic";
import type {
  SyllabusCourse,
  TheoryCourseRef,
} from "@/features/syllabus/types";

interface SyllabusWorkspaceProps {
  theoryCourses: TheoryCourseRef[];
  courses: SyllabusCourse[];
  hasGeminiKey: boolean;
  hasGroqKey: boolean;
  timetableMissingMigration: boolean;
}

export function SyllabusWorkspace({
  theoryCourses,
  courses,
  hasGeminiKey,
  hasGroqKey,
  timetableMissingMigration,
}: SyllabusWorkspaceProps) {
  const overall = calculateOverallProgress(courses);

  const matchedIds = new Set<string>();
  const pairedTheory = theoryCourses.map((theory) => {
    const matched = findMatchingCourse(theory, courses);
    if (matched) matchedIds.add(matched.id);
    return { theory, matched };
  });

  const uploadedTheoryCount = pairedTheory.filter((item) =>
    Boolean(item.matched),
  ).length;
  const unmatchedSaved = courses.filter((course) => !matchedIds.has(course.id));

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <h1 className="type-t2">Syllabus</h1>
            <span
              tabIndex={0}
              role="img"
              aria-label="Labs and practicals are excluded automatically. Tick every subtopic to complete a chapter."
              title="Labs and practicals are excluded automatically. Tick every subtopic in a chapter to mark it completed."
              className="inline-flex h-5 w-5 cursor-help items-center justify-center rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-muted)] hover:border-[var(--border-hover)] hover:text-[var(--text-primary)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]"
            >
              <Info className="h-3 w-3" aria-hidden="true" />
            </span>
          </div>
          <p className="type-t4">
            Chapters and subtopics per theory course.
          </p>
        </div>

        <Badge variant={uploadedTheoryCount === pairedTheory.length && pairedTheory.length > 0 ? "ok" : "neutral"}>
          {uploadedTheoryCount} of {pairedTheory.length} uploaded
        </Badge>
      </div>

      {/* Overall Progress Card with T1 Hero Percentage */}
      <Card>
        <CardContent className="space-y-4 p-5">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div className="space-y-1">
              <p className="type-t5">Overall progress</p>
              <p className="type-t6 text-[var(--text-muted)]">
                {overall.completed} of {overall.total} subtopics done
              </p>
            </div>
            <p className="type-t1">{overall.percent}%</p>
          </div>

          <div
            role="progressbar"
            aria-label="Overall syllabus completion"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={overall.percent}
            className="h-2 w-full overflow-hidden rounded-full bg-[var(--bg-elevated)]"
          >
            <div
              className={`h-full rounded-full transition-[width] duration-300 ${
                overall.percent === 100 && overall.total > 0
                  ? "bg-emerald-500"
                  : "bg-[var(--accent)]"
              }`}
              style={{ width: `${overall.percent}%` }}
            />
          </div>
        </CardContent>
      </Card>

      {timetableMissingMigration ? (
        <Alert variant="warning">
          Run{" "}
          <code className="font-mono text-[var(--text-primary)]">
            supabase/migrations/0003_stage2_timetable.sql
          </code>{" "}
          in Supabase SQL Editor to load theory courses from your timetable.
        </Alert>
      ) : null}

      {/* 2-Column Course Grid */}
      <section aria-labelledby="theory-courses-heading" className="space-y-3">
        <h2 id="theory-courses-heading" className="type-t5 scroll-mt-20">
          Courses ({pairedTheory.length})
        </h2>

        {pairedTheory.length === 0 ? (
          <Card>
            <CardContent className="p-10 text-center">
              <p className="type-t3">No theory courses found</p>
              <p className="type-t4 mt-1">
                Upload your schedule in{" "}
                <Link
                  href="/timetable"
                  className="font-medium text-[var(--accent)] underline-offset-2 hover:underline"
                >
                  Timetable
                </Link>{" "}
                first.
              </p>
            </CardContent>
          </Card>
        ) : (
          <div className="grid grid-cols-1 items-start gap-4 md:grid-cols-2">
            {pairedTheory.map(({ theory, matched }) => (
              <CourseSyllabusCard
                key={theory.key}
                courseName={theory.course_name}
                courseCode={theory.course_code}
                savedCourse={matched}
                allSavedCourses={courses}
                hasGeminiKey={hasGeminiKey}
                hasGroqKey={hasGroqKey}
              />
            ))}
          </div>
        )}
      </section>

      {unmatchedSaved.length > 0 ? (
        <section aria-labelledby="other-syllabi-heading" className="space-y-3">
          <h2 id="other-syllabi-heading" className="type-t5 scroll-mt-20">
            Other saved syllabi ({unmatchedSaved.length})
          </h2>
          <div className="grid grid-cols-1 items-start gap-4 md:grid-cols-2">
            {unmatchedSaved.map((course) => (
              <CourseSyllabusCard
                key={course.id}
                courseName={course.course_name}
                courseCode={course.course_code}
                savedCourse={course}
                allSavedCourses={courses}
                hasGeminiKey={hasGeminiKey}
                hasGroqKey={hasGroqKey}
              />
            ))}
          </div>
        </section>
      ) : null}
    </div>
  );
}
