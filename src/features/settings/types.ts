export const API_KEY_PROVIDERS = ["gemini", "groq", "github"] as const;
export type ApiKeyProvider = (typeof API_KEY_PROVIDERS)[number];

export interface SavedApiKeyMeta {
  provider: ApiKeyProvider;
  last4: string;
  updated_at: string;
}

export interface SyncTokenMeta {
  id: string;
  last4: string;
  created_at: string;
  last_used_at: string | null;
}

export interface UserSettingsData {
  weather_location_label: string | null;
  weather_latitude: number | null;
  weather_longitude: number | null;
  timezone: string | null;
  updated_at: string | null;
}

export interface SettingsPageLoadResult {
  status: "ok" | "error";
  errorTitle?: string;
  errorMessage?: string;
  apiKeys: SavedApiKeyMeta[];
  activeSyncToken: SyncTokenMeta | null;
  settings: UserSettingsData;
  encryptionConfigured: boolean;
  accountDeleteConfigured: boolean;
}

export const API_KEY_PROVIDER_META: Record<
  ApiKeyProvider,
  { name: string; description: string; placeholder: string }
> = {
  gemini: {
    name: "Gemini API key",
    description:
      "Primary AI key used for sorting your emails and reading uploaded documents (starting in Stages 2–4).",
    placeholder: "Paste your Gemini API key",
  },
  groq: {
    name: "Groq API key",
    description:
      "Optional backup AI key used only when your Gemini key hits its limit.",
    placeholder: "Paste your Groq API key",
  },
  github: {
    name: "GitHub personal access token",
    description:
      "Read-only token for viewing your repositories, commits, issues, and pull requests (Stage 6).",
    placeholder: "Paste your GitHub token",
  },
};
