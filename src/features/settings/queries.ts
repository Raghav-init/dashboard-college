import { cache } from "react";
import type {
  ProjectApiKeyMeta,
  SavedApiKeyMeta,
  SettingsPageLoadResult,
  SyncTokenMeta,
  UserSettingsData,
} from "@/features/settings/types";
import { getEncryptionKeyBuffer, getServiceRoleKey } from "@/lib/env";
import { createServerSupabaseClient } from "@/lib/supabase/server";

const EMPTY_SETTINGS: UserSettingsData = {
  weather_location_label: null,
  weather_latitude: null,
  weather_longitude: null,
  timezone: null,
  updated_at: null,
};

export const loadSettingsData = cache(
  async (): Promise<SettingsPageLoadResult> => {
    const encryptionConfigured = getEncryptionKeyBuffer() !== null;
    const accountDeleteConfigured = getServiceRoleKey() !== null;

    const supabase = await createServerSupabaseClient();
    if (!supabase) {
      return {
        status: "error",
        errorTitle: "Supabase is not configured",
        errorMessage:
          "Add NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY to your environment variables.",
        apiKeys: [],
        activeSyncToken: null,
        projectApiKeys: [],
        projectApiKeysMissingMigration: false,
        settings: EMPTY_SETTINGS,
        encryptionConfigured,
        accountDeleteConfigured,
      };
    }

    // Explicitly select metadata columns only — never read ciphertext, iv, auth_tag, or token_hash.
    const [keysResult, tokenResult, settingsResult, projectKeysResult] =
      await Promise.all([
        supabase
          .from("user_api_keys")
          .select("provider, last4, updated_at")
          .order("provider", { ascending: true }),
        supabase
          .from("user_sync_tokens")
          .select("id, last4, created_at, last_used_at")
          .is("revoked_at", null)
          .order("created_at", { ascending: false })
          .limit(1)
          .maybeSingle(),
        supabase
          .from("user_settings")
          .select(
            "weather_location_label, weather_latitude, weather_longitude, timezone, updated_at",
          )
          .maybeSingle(),
        supabase
          .from("user_project_api_keys")
          .select("id, label, last4, created_at, last_used_at")
          .is("revoked_at", null)
          .order("created_at", { ascending: false }),
      ]);

    const firstError =
      keysResult.error ?? tokenResult.error ?? settingsResult.error;

    if (firstError) {
      const isPermissionDenied = firstError.code === "42501";
      const isMissingTable =
        firstError.code === "42P01" || firstError.code === "PGRST205";

      return {
        status: "error",
        errorTitle: isPermissionDenied
          ? "Database permission denied"
          : isMissingTable
            ? "Settings tables are missing"
            : "Could not load settings",
        errorMessage: isPermissionDenied
          ? "Run supabase/migrations/0004_grant_table_privileges.sql in your Supabase SQL Editor, then refresh this page."
          : isMissingTable
            ? "Run supabase/migrations/0002_stage1_multiuser_settings.sql in your Supabase SQL Editor, then refresh this page."
            : "The database query for your settings failed. Check your Supabase connection and try again.",
        apiKeys: [],
        activeSyncToken: null,
        projectApiKeys: [],
        projectApiKeysMissingMigration: false,
        settings: EMPTY_SETTINGS,
        encryptionConfigured,
        accountDeleteConfigured,
      };
    }

    const projectApiKeysMissingMigration = Boolean(
      projectKeysResult.error &&
        (projectKeysResult.error.code === "42P01" ||
          projectKeysResult.error.code === "PGRST205" ||
          projectKeysResult.error.code === "42501"),
    );

    return {
      status: "ok",
      apiKeys: (keysResult.data ?? []) as SavedApiKeyMeta[],
      activeSyncToken: (tokenResult.data as SyncTokenMeta | null) ?? null,
      projectApiKeys: (projectKeysResult.error
        ? []
        : projectKeysResult.data ?? []) as ProjectApiKeyMeta[],
      projectApiKeysMissingMigration,
      settings: (settingsResult.data as UserSettingsData | null) ?? EMPTY_SETTINGS,
      encryptionConfigured,
      accountDeleteConfigured,
    };
  },
);
