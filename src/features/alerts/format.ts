import type { AlertKind, AlertSeverity } from "@/features/alerts/types";

export const ALERT_KIND_LABELS: Record<AlertKind, string> = {
  ai_limit: "AI limit reached",
  missing_api_key: "API key missing",
  mails_waiting: "Mails waiting",
  mail_sync_stopped: "Mail sync stopped",
  upload_error: "Upload error",
  database_error: "Database error",
  github_token_expired: "GitHub token expired",
  system: "System notice",
};

export function getAlertKindLabel(kind: AlertKind): string {
  return ALERT_KIND_LABELS[kind] ?? "System notice";
}

export function getAlertBadgeVariant(
  severity: AlertSeverity,
): "accent" | "warning" | "danger" {
  if (severity === "error") return "danger";
  if (severity === "warning") return "warning";
  return "accent";
}

export function formatAlertTimestamp(isoString: string): string {
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) {
    return "Unknown time";
  }

  return new Intl.DateTimeFormat("en-IN", {
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
}
