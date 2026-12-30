import type { Metadata } from "next";
import { XCircle } from "lucide-react";
import { Alert } from "@/components/ui/alert";
import { MailsWorkspace } from "@/features/mails/components/mails-workspace";
import { loadMailsData } from "@/features/mails/queries";

export const metadata: Metadata = {
  title: "Mails",
};

export const dynamic = "force-dynamic";

export default async function MailsPage() {
  const data = await loadMailsData();

  if (data.status === "error") {
    return (
      <div className="space-y-6">
        <h1 className="type-t2">Mails</h1>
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
    <MailsWorkspace
      userId={data.userId}
      userTimezone={data.userTimezone}
      initialEmails={data.emails}
      initialSyncStatus={data.syncStatus}
      courseCodes={data.courseCodes}
      mailFilterPrompt={data.mailFilterPrompt}
      hasActiveSyncToken={data.hasActiveSyncToken}
      hasGeminiKey={data.hasGeminiKey}
      hasGroqKey={data.hasGroqKey}
      migrationV2Missing={data.migrationV2Missing}
    />
  );
}
