import type { Metadata } from "next";
import { XCircle } from "lucide-react";
import { Alert } from "@/components/ui/alert";
import { SyllabusWorkspace } from "@/features/syllabus/components/syllabus-workspace";
import { loadSyllabusData } from "@/features/syllabus/queries";

export const metadata: Metadata = {
  title: "Syllabus",
};

export const dynamic = "force-dynamic";

export default async function SyllabusPage() {
  const data = await loadSyllabusData();

  if (data.status === "error") {
    return (
      <div className="space-y-6">
        <h1 className="type-t2">Syllabus</h1>
        <Alert variant="error" className="flex items-start gap-3">
          <XCircle
            className="mt-0.5 h-4 w-4 shrink-0 text-rose-600 dark:text-rose-400"
            aria-hidden="true"
          />
          <div>
            <p className="font-medium text-rose-700 dark:text-rose-400">
              {data.errorTitle}
            </p>
            <p className="mt-0.5 text-[var(--text-secondary)]">
              {data.errorMessage}
            </p>
          </div>
        </Alert>
      </div>
    );
  }

  return (
    <SyllabusWorkspace
      theoryCourses={data.theoryCourses}
      courses={data.courses}
      hasGeminiKey={data.hasGeminiKey}
      hasGroqKey={data.hasGroqKey}
      timetableMissingMigration={data.timetableMissingMigration}
    />
  );
}
