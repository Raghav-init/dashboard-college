"use client";

import { useState, useTransition } from "react";
import { Check, Copy, Mail, RefreshCw, ShieldOff } from "lucide-react";
import { useToast } from "@/components/toast-provider";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  generateSyncTokenAction,
  revokeSyncTokenAction,
} from "@/features/settings/actions";
import type { SyncTokenMeta } from "@/features/settings/types";

interface SyncTokenSectionProps {
  activeToken: SyncTokenMeta | null;
}

export function SyncTokenSection({ activeToken }: SyncTokenSectionProps) {
  const { showToast } = useToast();
  const [revealedToken, setRevealedToken] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  const handleGenerate = () => {
    setError(null);
    setCopied(false);
    startTransition(async () => {
      const res = await generateSyncTokenAction();
      if (!res.ok) {
        setError(res.error ?? "Could not create sync token.");
        showToast(res.error ?? "Could not create sync token.", "error");
        return;
      }
      setRevealedToken(res.rawToken ?? null);
      showToast(res.message ?? "Sync token generated.", "ok");
    });
  };

  const handleRevoke = () => {
    if (
      typeof window !== "undefined" &&
      !window.confirm(
        "Revoke this Gmail sync token? Apps Script stops syncing immediately.",
      )
    ) {
      return;
    }
    setError(null);
    setRevealedToken(null);
    setCopied(false);
    startTransition(async () => {
      const res = await revokeSyncTokenAction();
      if (!res.ok) {
        setError(res.error ?? "Could not revoke sync token.");
        showToast(res.error ?? "Could not revoke sync token.", "error");
        return;
      }
      showToast("Sync token revoked.", "ok");
    });
  };

  const handleCopy = async () => {
    if (!revealedToken) return;
    try {
      await navigator.clipboard.writeText(revealedToken);
      setCopied(true);
      showToast("Sync token copied.", "ok");
    } catch {
      setError("Could not copy automatically. Copy the token manually.");
      showToast("Could not copy automatically.", "error");
    }
  };

  return (
    <Card>
      <CardHeader>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-primary)]">
              <Mail className="h-4 w-4" aria-hidden="true" />
            </span>
            <div>
              <CardTitle>Gmail sync token</CardTitle>
              <CardDescription className="text-xs">
                Stored strictly as a SHA-256 hash. Shown once on creation.
              </CardDescription>
            </div>
          </div>
          {activeToken ? (
            <Badge variant="ok">Active · ••••{activeToken.last4}</Badge>
          ) : (
            <Badge variant="neutral">No active token</Badge>
          )}
        </div>
      </CardHeader>

      <CardContent className="space-y-4">
        {/* Scannable 2-bullet Apps Script callout */}
        <Alert variant="info">
          <ul className="list-disc space-y-1 pl-4 text-xs leading-relaxed text-[var(--text-secondary)]">
            <li>
              Run{" "}
              <code translate="no" className="font-mono text-[var(--text-primary)]">
                integrations/gmail/Code.gs
              </code>{" "}
              inside the exact Gmail account you want to sync (usually your
              college inbox).
            </li>
            <li>
              The script appends{" "}
              <code translate="no" className="font-mono text-[var(--text-primary)]">
                ?authuser=
              </code>{" "}
              automatically so Gmail links open the right mailbox across
              devices.
            </li>
          </ul>
        </Alert>

        {error ? <Alert variant="error">{error}</Alert> : null}

        {revealedToken ? (
          <Alert variant="warning" className="space-y-3">
            <p className="text-xs font-medium text-amber-700 dark:text-amber-400">
              Copy this token now — it will not be shown again.
            </p>
            <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
              <code
                translate="no"
                className="block w-full overflow-x-auto rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-2 font-mono text-xs text-[var(--text-primary)]"
              >
                {revealedToken}
              </code>
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="shrink-0"
                onClick={() => void handleCopy()}
              >
                {copied ? (
                  <Check
                    className="h-3.5 w-3.5 text-emerald-500"
                    aria-hidden="true"
                  />
                ) : (
                  <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                )}
                <span>{copied ? "Copied" : "Copy"}</span>
              </Button>
            </div>
          </Alert>
        ) : null}

        <div className="flex flex-wrap gap-2">
          <Button
            type="button"
            variant={activeToken ? "outline" : "default"}
            disabled={isPending}
            onClick={handleGenerate}
          >
            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
            <span>
              {isPending
                ? "Working…"
                : activeToken
                  ? "Regenerate token"
                  : "Generate sync token"}
            </span>
          </Button>

          {activeToken ? (
            <Button
              type="button"
              variant="ghost"
              disabled={isPending}
              onClick={handleRevoke}
              className="text-rose-600 hover:bg-rose-50 hover:text-rose-700 dark:text-rose-400 dark:hover:bg-rose-500/10"
            >
              <ShieldOff className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Revoke</span>
            </Button>
          ) : null}
        </div>
      </CardContent>
    </Card>
  );
}
