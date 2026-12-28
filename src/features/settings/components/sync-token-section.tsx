"use client";

import { useState, useTransition } from "react";
import { Check, Copy, Mail, RefreshCw, ShieldOff } from "lucide-react";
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
  const [revealedToken, setRevealedToken] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  const handleGenerate = () => {
    setError(null);
    setStatusMessage(null);
    setCopied(false);
    startTransition(async () => {
      const res = await generateSyncTokenAction();
      if (!res.ok) {
        setError(res.error ?? "Could not create sync token.");
        return;
      }
      setRevealedToken(res.rawToken ?? null);
      setStatusMessage(res.message ?? "Sync token created.");
    });
  };

  const handleRevoke = () => {
    if (
      typeof window !== "undefined" &&
      !window.confirm(
        "Revoke this Gmail sync token? Any Apps Script using it will stop syncing immediately.",
      )
    ) {
      return;
    }
    setError(null);
    setStatusMessage(null);
    setRevealedToken(null);
    setCopied(false);
    startTransition(async () => {
      const res = await revokeSyncTokenAction();
      if (!res.ok) {
        setError(res.error ?? "Could not revoke sync token.");
        return;
      }
      setStatusMessage(res.message ?? "Sync token revoked.");
    });
  };

  const handleCopy = async () => {
    if (!revealedToken) return;
    try {
      await navigator.clipboard.writeText(revealedToken);
      setCopied(true);
    } catch {
      setError("Could not copy automatically. Select and copy the token manually.");
    }
  };

  return (
    <Card>
      <CardHeader>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-accent-soft text-accent">
              <Mail className="h-4 w-4" aria-hidden="true" />
            </span>
            <CardTitle>Gmail sync token</CardTitle>
          </div>
          {activeToken ? (
            <Badge variant="ok" className="tabular-nums">
              Active (••••{activeToken.last4})
            </Badge>
          ) : (
            <Badge variant="neutral">No active token</Badge>
          )}
        </div>
        <CardDescription>
          Connects your own Google Apps Script (Stage 4) to your account. Only a
          one-way SHA-256 hash is saved in the database. Revoking immediately
          stops old scripts from syncing.
        </CardDescription>
      </CardHeader>

      <CardContent className="space-y-4">
        <Alert variant="info">
          <p className="font-medium text-ink">
            Which Gmail account should run Apps Script?
          </p>
          <p className="mt-1 text-xs leading-relaxed text-ink-muted">
            You <strong className="text-ink">must</strong> create and run{" "}
            <code translate="no" className="text-ink">
              Code.gs
            </code>{" "}
            inside the exact Gmail account whose emails you want to sync
            (usually your <strong className="text-ink">college Gmail</strong>).
            Your dashboard login itself can be any Google account. The latest{" "}
            <code translate="no" className="text-ink">
              Code.gs
            </code>{" "}
            also adds <code translate="no" className="text-ink">?authuser=</code>{" "}
            automatically so Gmail buttons open the right mailbox on every
            phone and laptop.
          </p>
        </Alert>

        {error ? <Alert variant="error">{error}</Alert> : null}

        {revealedToken ? (
          <Alert variant="warning" className="space-y-3">
            <p className="font-medium text-warning">
              Copy this token now—it will not be shown again
            </p>
            <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
              <code
                translate="no"
                className="block w-full overflow-x-auto rounded-md border border-line bg-surface px-3 py-2 text-xs text-ink"
              >
                {revealedToken}
              </code>
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="shrink-0"
                onClick={handleCopy}
              >
                {copied ? (
                  <Check className="h-3.5 w-3.5 text-ok" aria-hidden="true" />
                ) : (
                  <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                )}
                <span>{copied ? "Copied" : "Copy token"}</span>
              </Button>
            </div>
          </Alert>
        ) : statusMessage ? (
          <Alert variant="ok">{statusMessage}</Alert>
        ) : null}

        <div className="flex flex-wrap gap-2">
          <Button type="button" disabled={isPending} onClick={handleGenerate}>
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
              variant="outline"
              disabled={isPending}
              onClick={handleRevoke}
            >
              <ShieldOff className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Revoke token</span>
            </Button>
          ) : null}
        </div>
      </CardContent>
    </Card>
  );
}
