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

export interface ProjectApiKeyMeta {
  id: string;
  label: string;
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
  projectApiKeys: ProjectApiKeyMeta[];
  projectApiKeysMissingMigration: boolean;
  settings: UserSettingsData;
  encryptionConfigured: boolean;
  accountDeleteConfigured: boolean;
}

export const API_KEY_PROVIDER_META: Record<
  ApiKeyProvider,
  {
    name: string;
    description: string;
    placeholder: string;
    keyUrl: string;
    keyUrlLabel: string;
    keyTip: string;
  }
> = {
  gemini: {
    name: "Gemini API key",
    description:
      "Primary AI key used for sorting your emails and reading uploaded documents.",
    placeholder: "Paste your Gemini API key",
    keyUrl: "https://aistudio.google.com/app/apikey",
    keyUrlLabel: "Get Gemini key",
    keyTip: "Create or copy a key in Google AI Studio, then paste it back here.",
  },
  groq: {
    name: "Groq API key",
    description:
      "Optional backup AI key used only when your Gemini key hits its limit.",
    placeholder: "Paste your Groq API key",
    keyUrl: "https://console.groq.com/keys",
    keyUrlLabel: "Get Groq key",
    keyTip: "Create a key in Groq Console, then paste it back here.",
  },
  github: {
    name: "GitHub personal access token",
    description:
      "Read-only token for viewing your repositories, commits, issues, and pull requests.",
    placeholder: "Paste your GitHub token",
    keyUrl: "https://github.com/settings/tokens",
    keyUrlLabel: "Create GitHub token",
    keyTip:
      "Generate a read-only token on GitHub (public/repo read access), then paste it back here.",
  },
};
