import type { Metadata } from "next";
import { XCircle } from "lucide-react";
import { Alert } from "@/components/ui/alert";
import { TimetableWorkspace } from "@/features/timetable/components/timetable-workspace";
import { loadTimetableData } from "@/features/timetable/queries";

export const metadata: Metadata = {
  title: "Timetable",
};

export const dynamic = "force-dynamic";

export default async function TimetablePage() {
  const data = await loadTimetableData();

  if (data.status === "error") {
    return (
      <div className="space-y-6">
        <div className="space-y-1">
          <h1 className="type-t2">Timetable</h1>
        </div>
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
    <TimetableWorkspace
      entries={data.entries}
      overrides={data.overrides}
      timezone={data.timezone}
      saturdayFollowDay={data.saturdayFollowDay}
      hasGeminiKey={data.hasGeminiKey}
      hasGroqKey={data.hasGroqKey}
    />
  );
}
