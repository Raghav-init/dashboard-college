import type { Metadata } from "next";
import {
  normalizeSettingsTab,
  SettingsTabs,
} from "@/features/settings/components/settings-tabs";
import { loadSettingsData } from "@/features/settings/queries";

export const metadata: Metadata = {
  title: "Settings",
};

export const dynamic = "force-dynamic";

interface SettingsPageProps {
  searchParams: Promise<{ tab?: string }>;
}

export default async function SettingsPage({ searchParams }: SettingsPageProps) {
  const [params, data] = await Promise.all([searchParams, loadSettingsData()]);
  const initialTab = normalizeSettingsTab(params.tab);

  return (
    <SettingsTabs
      initialTab={initialTab}
      loadError={
        data.status === "error"
          ? {
              title: data.errorTitle ?? "Could not load settings",
              message: data.errorMessage ?? "Please refresh and try again.",
            }
          : null
      }
      apiKeys={data.apiKeys}
      encryptionConfigured={data.encryptionConfigured}
      activeSyncToken={data.activeSyncToken}
      projectApiKeys={data.projectApiKeys}
      projectApiKeysMissingMigration={data.projectApiKeysMissingMigration}
      settings={data.settings}
      accountDeleteConfigured={data.accountDeleteConfigured}
    />
  );
}
