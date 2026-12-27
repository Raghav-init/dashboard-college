import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft, XCircle } from "lucide-react";
import { Alert } from "@/components/ui/alert";
import { MailsWorkspace } from "@/features/mails/components/mails-workspace";
import { loadMailsData } from "@/features/mails/queries";

export const metadata: Metadata = {
  title: "Mails",
};

export const dynamic = "force-dynamic";

export default async function MailsPage() {
  const data = await loadMailsData();

  return (
    <div className="space-y-6">
      <div>
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 rounded-md text-sm font-medium text-accent hover:text-accent-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          <span>Back to home</span>
        </Link>
      </div>

      <section className="space-y-1">
        <h1 className="text-balance text-2xl font-semibold tracking-tight text-ink sm:text-3xl">
          Mails
        </h1>
        <p className="text-sm text-ink-muted">
          Sorted by content with multi-tab support, Read ticks, personal AI
          rules, Hidden restore view, and live cross-device sync.
        </p>
      </section>

      {data.status === "error" ? (
        <Alert variant="error" className="flex items-start gap-3">
          <XCircle
            className="mt-0.5 h-4 w-4 shrink-0 text-danger"
            aria-hidden="true"
          />
          <div>
            <p className="font-medium text-danger">{data.errorTitle}</p>
            <p className="mt-0.5 text-ink-muted">{data.errorMessage}</p>
          </div>
        </Alert>
      ) : (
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
      )}
    </div>
  );
}
