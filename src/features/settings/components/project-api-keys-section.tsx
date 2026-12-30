"use client";

import { useState, useTransition } from "react";
import { Check, Code2, Copy, Plus, ShieldOff } from "lucide-react";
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
import { Input, Label } from "@/components/ui/input";
import {
  generateProjectApiKeyAction,
  revokeProjectApiKeyAction,
} from "@/features/settings/actions";
import type { ProjectApiKeyMeta } from "@/features/settings/types";
import { formatCompactDate } from "@/lib/display-format";

interface ProjectApiKeysSectionProps {
  keys: ProjectApiKeyMeta[];
  missingMigration: boolean;
}

export function ProjectApiKeysSection({
  keys,
  missingMigration,
}: ProjectApiKeysSectionProps) {
  const { showToast } = useToast();
  const [label, setLabel] = useState("");
  const [revealedKey, setRevealedKey] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  const handleCreate = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError(null);
    setCopied(false);
    setRevealedKey(null);

    startTransition(async () => {
      const res = await generateProjectApiKeyAction(label);
      if (!res.ok) {
        setError(res.error ?? "Could not create API key.");
        showToast(res.error ?? "Could not create API key.", "error");
        return;
      }
      setLabel("");
      setRevealedKey(res.rawToken ?? null);
      showToast("Developer API key created.", "ok");
    });
  };

  const handleRevoke = (item: ProjectApiKeyMeta) => {
    if (
      typeof window !== "undefined" &&
      !window.confirm(`Revoke API key "${item.label}"?`)
    ) {
      return;
    }
    setError(null);
    startTransition(async () => {
      const res = await revokeProjectApiKeyAction(item.id);
      if (!res.ok) {
        setError(res.error ?? "Could not revoke API key.");
        showToast(res.error ?? "Could not revoke API key.", "error");
        return;
      }
      showToast(`Revoked "${item.label}".`, "ok");
    });
  };

  const handleCopy = async () => {
    if (!revealedKey) return;
    try {
      await navigator.clipboard.writeText(revealedKey);
      setCopied(true);
      showToast("API key copied.", "ok");
    } catch {
      setError("Could not copy automatically.");
      showToast("Could not copy automatically.", "error");
    }
  };

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center gap-2.5">
          <span className="flex h-8 w-8 items-center justify-center rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-primary)]">
            <Code2 className="h-4 w-4" aria-hidden="true" />
          </span>
          <div>
            <CardTitle>Developer API</CardTitle>
            <CardDescription className="text-xs">
              Read-only <code className="font-mono">cdk_…</code> keys for{" "}
              <code className="font-mono">/api/v1/&lt;resource&gt;</code> (JSON
              or CSV).
            </CardDescription>
          </div>
        </div>
      </CardHeader>

      <CardContent className="space-y-4">
        {missingMigration ? (
          <Alert variant="warning">
            Run{" "}
            <code translate="no" className="font-mono text-[var(--text-primary)]">
              supabase/migrations/0011_stage6_api_keys.sql
            </code>{" "}
            to enable project API keys.
          </Alert>
        ) : null}

        <form onSubmit={handleCreate} className="flex flex-col gap-2 sm:flex-row">
          <Label htmlFor="project-key-label" className="sr-only">
            API key label
          </Label>
          <Input
            id="project-key-label"
            value={label}
            onChange={(event) => setLabel(event.target.value)}
            placeholder="Key label (e.g. Portfolio, CLI)…"
            disabled={missingMigration || isPending}
            required
          />
          <Button
            type="submit"
            disabled={missingMigration || isPending || !label.trim()}
            className="h-9 shrink-0"
          >
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{isPending ? "Creating…" : "Create key"}</span>
          </Button>
        </form>

        {revealedKey ? (
          <Alert variant="warning" className="space-y-3">
            <p className="text-xs font-medium text-amber-700 dark:text-amber-400">
              Copy this API key now — it will not be shown again.
            </p>
            <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
              <code
                translate="no"
                className="block w-full overflow-x-auto rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-2 font-mono text-xs text-[var(--text-primary)]"
              >
                {revealedKey}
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

        {error ? (
          <Alert variant="error">
            <p aria-live="polite">{error}</p>
          </Alert>
        ) : null}

        {keys.length > 0 ? (
          <ul className="divide-y divide-[var(--border-subtle)] rounded-xl border border-[var(--border-subtle)]">
            {keys.map((item) => (
              <li
                key={item.id}
                className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 text-sm"
              >
                <div className="min-w-0 space-y-0.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-medium text-[var(--text-primary)]">
                      {item.label}
                    </span>
                    <Badge variant="ok">••••{item.last4}</Badge>
                  </div>
                  <p className="type-t6 text-[11px] text-[var(--text-muted)]">
                    Created {formatCompactDate(item.created_at)}
                    {item.last_used_at
                      ? ` · Used ${formatCompactDate(item.last_used_at)}`
                      : ""}
                  </p>
                </div>

                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  disabled={isPending}
                  onClick={() => handleRevoke(item)}
                  className="text-rose-600 hover:bg-rose-50 hover:text-rose-700 dark:text-rose-400 dark:hover:bg-rose-500/10"
                >
                  <ShieldOff className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Revoke</span>
                </Button>
              </li>
            ))}
          </ul>
        ) : null}
      </CardContent>
    </Card>
  );
}
