import type { Metadata } from "next";
import { XCircle } from "lucide-react";
import { Alert } from "@/components/ui/alert";
import { ExamsWorkspace } from "@/features/exams/components/exams-workspace";
import { loadExamsData } from "@/features/exams/queries";

export const metadata: Metadata = {
  title: "Exams",
};

export const dynamic = "force-dynamic";

export default async function ExamsPage() {
  const data = await loadExamsData();

  if (data.status === "error") {
    return (
      <div className="space-y-6">
        <h1 className="type-t2">Exams</h1>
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
    <ExamsWorkspace
      exams={data.exams}
      courses={data.courses}
      userTimezone={data.userTimezone}
      hasGeminiKey={data.hasGeminiKey}
      hasGroqKey={data.hasGroqKey}
      scopeMigrationMissing={data.scopeMigrationMissing}
    />
  );
}
