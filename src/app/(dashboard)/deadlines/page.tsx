import type { Metadata } from "next";
import { Alert } from "@/components/ui/alert";
import { DeadlinesWorkspace } from "@/features/deadlines/components/deadlines-workspace";
import { loadSegregatedDeadlines } from "@/features/deadlines/queries";

export const metadata: Metadata = {
  title: "Deadlines",
};

export const dynamic = "force-dynamic";

export default async function DeadlinesPage() {
  const data = await loadSegregatedDeadlines();

  if (data.status === "error") {
    return (
      <div className="space-y-4">
        <h1 className="text-2xl font-semibold tracking-tight text-ink sm:text-3xl">
          Deadlines
        </h1>
        <Alert variant="error">
          <p className="font-medium text-danger">{data.errorTitle}</p>
          <p className="mt-1 text-xs text-ink-muted">{data.errorMessage}</p>
        </Alert>
      </div>
    );
  }

  return <DeadlinesWorkspace data={data} />;
}
