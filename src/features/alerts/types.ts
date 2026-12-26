export const ALERT_KINDS = [
  "ai_limit",
  "missing_api_key",
  "mails_waiting",
  "mail_sync_stopped",
  "upload_error",
  "database_error",
  "github_token_expired",
  "system",
] as const;

export type AlertKind = (typeof ALERT_KINDS)[number];
export type AlertSeverity = "info" | "warning" | "error";

export interface AppAlert {
  id: string;
  kind: AlertKind;
  severity: AlertSeverity;
  title: string;
  message: string;
  is_resolved: boolean;
  created_at: string;
}

export type AlertsLoadResult =
  | { status: "ok"; alerts: AppAlert[] }
  | { status: "error"; title: string; message: string };
