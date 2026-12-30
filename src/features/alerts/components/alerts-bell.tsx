"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import {
  AlertTriangle,
  Bell,
  Check,
  CheckCircle2,
  Info,
  X,
  XCircle,
} from "lucide-react";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { resolveAlertAction } from "@/features/alerts/actions";
import {
  formatAlertTimestamp,
  getAlertBadgeVariant,
  getAlertKindLabel,
} from "@/features/alerts/format";
import type { AlertsLoadResult } from "@/features/alerts/types";
import { cn } from "@/lib/utils";

interface AlertsBellProps {
  result: AlertsLoadResult;
}

function PopoverResolveButton({
  alertId,
  onResolved,
}: {
  alertId: string;
  onResolved: (id: string) => void;
}) {
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  return (
    <div className="flex flex-col items-start gap-1">
      <Button
        type="button"
        variant="outline"
        size="sm"
        className="h-7 px-2.5 text-xs"
        disabled={isPending}
        onClick={() => {
          setError(null);
          startTransition(async () => {
            const res = await resolveAlertAction(alertId);
            if (!res.ok) {
              setError(res.error ?? "Failed to update alert.");
              return;
            }
            onResolved(alertId);
          });
        }}
      >
        <Check className="h-3 w-3" aria-hidden="true" />
        <span>{isPending ? "Saving…" : "Mark resolved"}</span>
      </Button>
      {error ? (
        <p role="alert" aria-live="polite" className="text-[11px] text-rose-600 dark:text-rose-400">
          {error}
        </p>
      ) : null}
    </div>
  );
}

export function AlertsBell({ result }: AlertsBellProps) {
  const [open, setOpen] = useState(false);
  const [pinned, setPinned] = useState(false);
  const [resolvedIds, setResolvedIds] = useState<string[]>([]);
  const containerRef = useRef<HTMLDivElement>(null);
  const closeTimerRef = useRef<number | null>(null);

  const visibleAlerts =
    result.status === "ok"
      ? result.alerts.filter((item) => !resolvedIds.includes(item.id))
      : [];

  const hasLoadError = result.status === "error";
  const hasErrorAlert = visibleAlerts.some((item) => item.severity === "error");
  const hasWarningAlert = visibleAlerts.some(
    (item) => item.severity === "warning",
  );
  const badgeCount = hasLoadError ? 1 : visibleAlerts.length;

  const badgeTone =
    hasLoadError || hasErrorAlert
      ? "bg-rose-600 text-white dark:bg-rose-500"
      : hasWarningAlert
        ? "bg-amber-600 text-white dark:bg-amber-500"
        : "bg-[var(--accent)] text-white";

  const clearCloseTimer = () => {
    if (closeTimerRef.current !== null) {
      window.clearTimeout(closeTimerRef.current);
      closeTimerRef.current = null;
    }
  };

  useEffect(() => {
    return () => clearCloseTimer();
  }, []);

  useEffect(() => {
    if (!open) return;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setOpen(false);
        setPinned(false);
      }
    };

    const handlePointerDown = (event: PointerEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(event.target as Node)
      ) {
        setOpen(false);
        setPinned(false);
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    document.addEventListener("pointerdown", handlePointerDown);
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      document.removeEventListener("pointerdown", handlePointerDown);
    };
  }, [open]);

  const handlePointerEnter = (event: React.PointerEvent<HTMLDivElement>) => {
    if (event.pointerType !== "mouse") return;
    clearCloseTimer();
    setOpen(true);
  };

  const handlePointerLeave = (event: React.PointerEvent<HTMLDivElement>) => {
    if (event.pointerType !== "mouse" || pinned) return;
    clearCloseTimer();
    closeTimerRef.current = window.setTimeout(() => {
      setOpen(false);
    }, 180);
  };

  const handleToggleClick = () => {
    clearCloseTimer();
    if (open && pinned) {
      setOpen(false);
      setPinned(false);
    } else {
      setOpen(true);
      setPinned(true);
    }
  };

  const ariaLabel = hasLoadError
    ? "Alerts (1 error)"
    : badgeCount > 0
      ? `Alerts (${badgeCount} active)`
      : "Alerts (all clear)";

  return (
    <div
      ref={containerRef}
      className="relative"
      onPointerEnter={handlePointerEnter}
      onPointerLeave={handlePointerLeave}
    >
      <button
        type="button"
        aria-label={ariaLabel}
        aria-expanded={open}
        aria-haspopup="dialog"
        aria-controls="alerts-popover"
        onClick={handleToggleClick}
        className={cn(
          "relative inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)] transition-all duration-150 hover:border-[var(--border-hover)] hover:bg-[var(--bg-elevated)] hover:text-[var(--text-primary)] active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]",
          open && "border-[var(--border-hover)] bg-[var(--bg-elevated)] text-[var(--text-primary)]",
        )}
      >
        <Bell className="h-4 w-4" aria-hidden="true" />
        {badgeCount > 0 ? (
          <span
            aria-hidden="true"
            className={cn(
              "absolute -top-1 -right-1 flex h-4 min-w-4 items-center justify-center rounded-full px-1 font-mono text-[10px] font-semibold leading-none tabular-nums ring-2 ring-[var(--bg-surface)]",
              badgeTone,
            )}
          >
            {badgeCount > 9 ? "9+" : badgeCount}
          </span>
        ) : null}
      </button>

      {open ? (
        <div
          id="alerts-popover"
          role="dialog"
          aria-label="Alerts"
          className="fixed inset-x-3 top-[calc(4rem+env(safe-area-inset-top))] z-50 rounded-xl border border-[var(--border-hover)] bg-[var(--bg-surface)]/95 text-[var(--text-primary)] shadow-xl backdrop-blur-md sm:absolute sm:inset-x-auto sm:top-full sm:right-0 sm:mt-2 sm:w-[24rem] dark:shadow-black/60"
        >
          <div className="flex items-center justify-between gap-2 border-b border-[var(--border-subtle)] px-4 py-3">
            <div className="flex items-center gap-2">
              <p className="text-[13px] font-semibold text-[var(--text-primary)]">
                Alerts
              </p>
              {hasLoadError ? (
                <Badge variant="danger">Error</Badge>
              ) : badgeCount > 0 ? (
                <Badge
                  variant={hasErrorAlert ? "danger" : hasWarningAlert ? "warning" : "accent"}
                >
                  {badgeCount} active
                </Badge>
              ) : (
                <Badge variant="ok">All clear</Badge>
              )}
            </div>
            <button
              type="button"
              aria-label="Close alerts"
              onClick={() => {
                setOpen(false);
                setPinned(false);
              }}
              className="inline-flex h-7 w-7 items-center justify-center rounded-md text-[var(--text-muted)] hover:bg-[var(--bg-elevated)] hover:text-[var(--text-primary)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]"
            >
              <X className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>

          <div className="max-h-[min(26rem,70vh)] space-y-2.5 overflow-y-auto overscroll-contain p-3">
            {result.status === "error" ? (
              <Alert variant="error" className="flex items-start gap-2.5 p-3">
                <XCircle
                  className="mt-0.5 h-4 w-4 shrink-0 text-rose-600 dark:text-rose-400"
                  aria-hidden="true"
                />
                <div className="min-w-0 space-y-0.5">
                  <p className="text-xs font-medium text-rose-700 dark:text-rose-400">
                    {result.title}
                  </p>
                  <p className="text-xs leading-relaxed text-[var(--text-secondary)]">
                    {result.message}
                  </p>
                </div>
              </Alert>
            ) : visibleAlerts.length === 0 ? (
              <Alert variant="ok" className="flex items-center gap-2.5 p-3">
                <CheckCircle2
                  className="h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400"
                  aria-hidden="true"
                />
                <p className="text-xs text-[var(--text-primary)]">
                  All clear. No active alerts.
                </p>
              </Alert>
            ) : (
              visibleAlerts.map((item) => {
                const variant =
                  item.severity === "error"
                    ? "error"
                    : item.severity === "warning"
                      ? "warning"
                      : "info";

                return (
                  <Alert key={item.id} variant={variant} className="space-y-2 p-3">
                    <div className="flex items-start gap-2.5">
                      {item.severity === "error" ? (
                        <XCircle
                          className="mt-0.5 h-4 w-4 shrink-0 text-rose-600 dark:text-rose-400"
                          aria-hidden="true"
                        />
                      ) : item.severity === "warning" ? (
                        <AlertTriangle
                          className="mt-0.5 h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400"
                          aria-hidden="true"
                        />
                      ) : (
                        <Info
                          className="mt-0.5 h-4 w-4 shrink-0 text-[var(--accent)]"
                          aria-hidden="true"
                        />
                      )}
                      <div className="min-w-0 flex-1 space-y-1">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <p className="break-words text-xs font-semibold text-[var(--text-primary)]">
                            {item.title}
                          </p>
                          <Badge
                            variant={getAlertBadgeVariant(item.severity)}
                            className="text-[10px]"
                          >
                            {getAlertKindLabel(item.kind)}
                          </Badge>
                        </div>
                        <p className="text-xs leading-relaxed text-[var(--text-secondary)]">
                          {item.message}
                        </p>
                        <p className="font-mono text-[10px] text-[var(--text-muted)] tabular-nums">
                          {formatAlertTimestamp(item.created_at)}
                        </p>
                      </div>
                    </div>

                    <div className="pl-6">
                      <PopoverResolveButton
                        alertId={item.id}
                        onResolved={(id) =>
                          setResolvedIds((prev) =>
                            prev.includes(id) ? prev : [...prev, id],
                          )
                        }
                      />
                    </div>
                  </Alert>
                );
              })
            )}
          </div>
        </div>
      ) : null}
    </div>
  );
}
