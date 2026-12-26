import { AlertTriangle, CheckCircle2, Info, XCircle } from "lucide-react";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { ResolveAlertButton } from "@/features/alerts/components/resolve-alert-button";
import {
  formatAlertTimestamp,
  getAlertBadgeVariant,
  getAlertKindLabel,
} from "@/features/alerts/format";
import { loadActiveAlerts } from "@/features/alerts/queries";

export async function AlertsPanel() {
  const result = await loadActiveAlerts();

  if (result.status === "error") {
    return (
      <section aria-labelledby="alerts-heading" className="space-y-2.5">
        <h2
          id="alerts-heading"
          className="scroll-mt-20 text-sm font-semibold text-ink"
        >
          Alerts
        </h2>
        <Alert variant="error" className="flex items-start gap-3">
          <XCircle
            className="mt-0.5 h-4 w-4 shrink-0 text-danger"
            aria-hidden="true"
          />
          <div>
            <p className="font-medium text-danger">{result.title}</p>
            <p className="mt-0.5 text-ink-muted">{result.message}</p>
          </div>
        </Alert>
      </section>
    );
  }

  if (result.alerts.length === 0) {
    return (
      <section aria-labelledby="alerts-heading" className="space-y-2.5">
        <h2
          id="alerts-heading"
          className="scroll-mt-20 text-sm font-semibold text-ink"
        >
          Alerts
        </h2>
        <Alert variant="ok" className="flex items-center gap-2.5 py-2.5">
          <CheckCircle2
            className="h-4 w-4 shrink-0 text-ok"
            aria-hidden="true"
          />
          <p className="text-sm text-ink">
            All clear. No active warnings or errors right now.
          </p>
        </Alert>
      </section>
    );
  }

  return (
    <section aria-labelledby="alerts-heading" className="space-y-2.5">
      <div className="flex items-center justify-between gap-3">
        <h2
          id="alerts-heading"
          className="scroll-mt-20 text-sm font-semibold text-ink"
        >
          Alerts
        </h2>
        <Badge variant="warning" className="tabular-nums">
          {result.alerts.length} active
        </Badge>
      </div>

      <div className="space-y-2.5">
        {result.alerts.map((item) => {
          const variant =
            item.severity === "error"
              ? "error"
              : item.severity === "warning"
                ? "warning"
                : "info";

          return (
            <Alert
              key={item.id}
              variant={variant}
              className="flex flex-col justify-between gap-3 sm:flex-row sm:items-start"
            >
              <div className="flex min-w-0 items-start gap-3">
                {item.severity === "error" ? (
                  <XCircle
                    className="mt-0.5 h-4 w-4 shrink-0 text-danger"
                    aria-hidden="true"
                  />
                ) : item.severity === "warning" ? (
                  <AlertTriangle
                    className="mt-0.5 h-4 w-4 shrink-0 text-warning"
                    aria-hidden="true"
                  />
                ) : (
                  <Info
                    className="mt-0.5 h-4 w-4 shrink-0 text-accent"
                    aria-hidden="true"
                  />
                )}
                <div className="min-w-0 space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="break-words font-medium text-ink">
                      {item.title}
                    </p>
                    <Badge variant={getAlertBadgeVariant(item.severity)}>
                      {getAlertKindLabel(item.kind)}
                    </Badge>
                  </div>
                  <p className="text-sm leading-relaxed text-ink-muted">
                    {item.message}
                  </p>
                  <p className="text-xs text-ink-muted tabular-nums">
                    {formatAlertTimestamp(item.created_at)}
                  </p>
                </div>
              </div>

              <div className="shrink-0 pl-7 sm:pl-0">
                <ResolveAlertButton alertId={item.id} />
              </div>
            </Alert>
          );
        })}
      </div>
    </section>
  );
}
