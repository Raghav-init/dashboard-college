import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft, XCircle } from "lucide-react";
import { Alert } from "@/components/ui/alert";
import { ApiKeysSection } from "@/features/settings/components/api-keys-section";
import { DeleteAccountSection } from "@/features/settings/components/delete-account-section";
import { ProjectApiKeysSection } from "@/features/settings/components/project-api-keys-section";
import { SyncTokenSection } from "@/features/settings/components/sync-token-section";
import { WeatherLocationSection } from "@/features/settings/components/weather-location-section";
import { loadSettingsData } from "@/features/settings/queries";

export const metadata: Metadata = {
  title: "Settings",
};

export const dynamic = "force-dynamic";

export default async function SettingsPage() {
  const data = await loadSettingsData();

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
          Settings
        </h1>
        <p className="text-sm text-ink-muted">
          Manage your own API keys, Gmail sync token, weather location, and
          account data.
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
        <div className="space-y-5">
          <ApiKeysSection
            savedKeys={data.apiKeys}
            encryptionConfigured={data.encryptionConfigured}
          />
          <SyncTokenSection activeToken={data.activeSyncToken} />
          <ProjectApiKeysSection
            keys={data.projectApiKeys}
            missingMigration={data.projectApiKeysMissingMigration}
          />
          <WeatherLocationSection settings={data.settings} />
        </div>
      )}

      <DeleteAccountSection configured={data.accountDeleteConfigured} />
    </div>
  );
}
