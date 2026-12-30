"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { SegmentedControl } from "@/components/segmented-control";
import { Alert } from "@/components/ui/alert";
import { ApiKeysSection } from "@/features/settings/components/api-keys-section";
import { DeleteAccountSection } from "@/features/settings/components/delete-account-section";
import { ProjectApiKeysSection } from "@/features/settings/components/project-api-keys-section";
import { SyncTokenSection } from "@/features/settings/components/sync-token-section";
import { WeatherLocationSection } from "@/features/settings/components/weather-location-section";
import type {
  ProjectApiKeyMeta,
  SavedApiKeyMeta,
  SyncTokenMeta,
  UserSettingsData,
} from "@/features/settings/types";

export type SettingsTabId =
  | "api-keys"
  | "gmail"
  | "location"
  | "developer"
  | "account";

const VALID_TABS = new Set<SettingsTabId>([
  "api-keys",
  "gmail",
  "location",
  "developer",
  "account",
]);

export function normalizeSettingsTab(raw?: string | null): SettingsTabId {
  if (raw && VALID_TABS.has(raw as SettingsTabId)) {
    return raw as SettingsTabId;
  }
  return "api-keys";
}

interface SettingsTabsProps {
  initialTab: SettingsTabId;
  loadError?: { title: string; message: string } | null;
  apiKeys: SavedApiKeyMeta[];
  encryptionConfigured: boolean;
  activeSyncToken: SyncTokenMeta | null;
  projectApiKeys: ProjectApiKeyMeta[];
  projectApiKeysMissingMigration: boolean;
  settings: UserSettingsData;
  accountDeleteConfigured: boolean;
}

export function SettingsTabs({
  initialTab,
  loadError,
  apiKeys,
  encryptionConfigured,
  activeSyncToken,
  projectApiKeys,
  projectApiKeysMissingMigration,
  settings,
  accountDeleteConfigured,
}: SettingsTabsProps) {
  const router = useRouter();
  const [activeTab, setActiveTab] = useState<SettingsTabId>(initialTab);

  const handleTabChange = (next: SettingsTabId) => {
    setActiveTab(next);
    router.replace(`/settings?tab=${next}`, { scroll: false });
  };

  return (
    <div className="space-y-6">
      <div className="space-y-1">
        <h1 className="type-t2">Settings</h1>
        <p className="type-t4">
          Personal keys, sync, location, and account controls.
        </p>
      </div>

      <div className="no-scrollbar scroll-fade-right scroll-fade-right-mobile-only overflow-x-auto pb-1">
        <SegmentedControl<SettingsTabId>
          ariaLabel="Settings sections"
          value={activeTab}
          onChange={handleTabChange}
          options={[
            { value: "api-keys", label: "API Keys" },
            { value: "gmail", label: "Gmail Sync" },
            { value: "location", label: "Location & Time" },
            { value: "developer", label: "Developer API" },
            { value: "account", label: "Account" },
          ]}
        />
      </div>

      {loadError && activeTab !== "account" ? (
        <Alert variant="error">
          <p className="font-medium text-rose-700 dark:text-rose-400">
            {loadError.title}
          </p>
          <p className="mt-0.5 text-[var(--text-secondary)]">
            {loadError.message}
          </p>
        </Alert>
      ) : null}

      {activeTab === "api-keys" && !loadError ? (
        <ApiKeysSection
          savedKeys={apiKeys}
          encryptionConfigured={encryptionConfigured}
        />
      ) : null}

      {activeTab === "gmail" && !loadError ? (
        <SyncTokenSection activeToken={activeSyncToken} />
      ) : null}

      {activeTab === "location" && !loadError ? (
        <WeatherLocationSection settings={settings} />
      ) : null}

      {activeTab === "developer" && !loadError ? (
        <ProjectApiKeysSection
          keys={projectApiKeys}
          missingMigration={projectApiKeysMissingMigration}
        />
      ) : null}

      {activeTab === "account" ? (
        <DeleteAccountSection configured={accountDeleteConfigured} />
      ) : null}
    </div>
  );
}
