"use client";

import Link from "next/link";
import { BookOpenCheck } from "lucide-react";
import { Alert } from "@/components/ui/alert";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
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

  const unmatchedSaved = courses.filter((course) => !matchedIds.has(course.id));

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader className="space-y-2 p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-accent-soft text-accent">
                <BookOpenCheck className="h-4 w-4" aria-hidden="true" />
              </span>
              <CardTitle>Overall progress</CardTitle>
            </div>
            <span className="text-sm font-semibold text-ink tabular-nums">
              {overall.percent}% ({overall.completed}/{overall.total})
            </span>
          </div>
          <div
            role="progressbar"
            aria-label="Overall syllabus completion"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={overall.percent}
            className="h-2.5 w-full overflow-hidden rounded-full bg-surface-muted"
          >
            <div
              className={`h-full rounded-full transition-[width] duration-200 ${overall.percent === 100 && overall.total > 0 ? "bg-ok" : "bg-accent-solid"}`}
              style={{ width: `${overall.percent}%` }}
            />
          </div>
        </CardHeader>
      </Card>

      {timetableMissingMigration ? (
        <Alert variant="warning">
          Run{" "}
          <code className="text-ink">
            supabase/migrations/0003_stage2_timetable.sql
          </code>{" "}
          in Supabase SQL Editor so theory courses can be loaded from your
          timetable.
        </Alert>
      ) : null}

      <section aria-labelledby="theory-courses-heading" className="space-y-4">
        <div className="space-y-0.5">
          <h2
            id="theory-courses-heading"
            className="scroll-mt-20 text-sm font-semibold text-ink"
          >
            Theory courses from your timetable ({pairedTheory.length})
          </h2>
          <p className="text-xs text-ink-muted">
            Lab and practical sessions are excluded automatically. Tick every
            subtopic in a chapter to mark that chapter completed.
          </p>
        </div>

        {pairedTheory.length === 0 ? (
          <Card>
            <CardContent className="p-6 text-center text-sm text-ink-muted">
              No theory courses found in your timetable yet. Upload your
              timetable in{" "}
              <Link
                href="/timetable"
                className="font-medium text-accent underline-offset-2 hover:underline"
              >
                Timetable
              </Link>{" "}
              and your theory courses will appear here automatically.
            </CardContent>
          </Card>
        ) : (
          <div className="space-y-4">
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
        <section aria-labelledby="other-syllabi-heading" className="space-y-4">
          <div className="space-y-0.5">
            <h2
              id="other-syllabi-heading"
              className="scroll-mt-20 text-sm font-semibold text-ink"
            >
              Other saved syllabi
            </h2>
            <p className="text-xs text-ink-muted">
              Previously saved courses that do not currently match a theory
              course in your timetable.
            </p>
          </div>
          <div className="space-y-4">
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
