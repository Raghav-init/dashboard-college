"use client";

import { useState, useTransition } from "react";
import { Check, Code2, Copy, Plus, ShieldOff } from "lucide-react";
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
import { formatMailDate } from "@/features/mails/logic";
import {
  generateProjectApiKeyAction,
  revokeProjectApiKeyAction,
} from "@/features/settings/actions";
import type { ProjectApiKeyMeta } from "@/features/settings/types";

interface ProjectApiKeysSectionProps {
  keys: ProjectApiKeyMeta[];
  missingMigration: boolean;
}

export function ProjectApiKeysSection({
  keys,
  missingMigration,
}: ProjectApiKeysSectionProps) {
  const [label, setLabel] = useState("");
  const [revealedKey, setRevealedKey] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  const handleCreate = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError(null);
    setMessage(null);
    setCopied(false);
    setRevealedKey(null);

    startTransition(async () => {
      const res = await generateProjectApiKeyAction(label);
      if (!res.ok) {
        setError(res.error ?? "Could not create API key.");
        return;
      }
      setLabel("");
      setRevealedKey(res.rawToken ?? null);
      setMessage(res.message ?? "API key created.");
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
    setMessage(null);
    startTransition(async () => {
      const res = await revokeProjectApiKeyAction(item.id);
      if (!res.ok) {
        setError(res.error ?? "Could not revoke API key.");
        return;
      }
      setMessage(res.message ?? "API key revoked.");
    });
  };

  const handleCopy = async () => {
    if (!revealedKey) return;
    try {
      await navigator.clipboard.writeText(revealedKey);
      setCopied(true);
    } catch {
      setError("Could not copy automatically. Copy the key manually.");
    }
  };

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center gap-2.5">
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-accent-soft text-accent">
            <Code2 className="h-4 w-4" aria-hidden="true" />
          </span>
          <CardTitle>API keys for your other projects</CardTitle>
        </div>
        <CardDescription>
          Read-only keys (<code translate="no">cdk_…</code>) for{" "}
          <code translate="no">/api/v1/&lt;resource&gt;</code> in JSON or CSV
          format (timetable, syllabus, todos, exams, mails, alerts). Only a
          SHA-256 hash is saved.
        </CardDescription>
      </CardHeader>

      <CardContent className="space-y-4">
        {missingMigration ? (
          <Alert variant="warning">
            Run{" "}
            <code translate="no" className="text-ink">
              supabase/migrations/0011_stage6_api_keys.sql
            </code>{" "}
            in Supabase SQL Editor to enable project API keys.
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
            className="shrink-0"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            <span>{isPending ? "Creating…" : "Create API key"}</span>
          </Button>
        </form>

        {revealedKey ? (
          <Alert variant="warning" className="space-y-3">
            <p className="font-medium text-warning">
              Copy this API key now—it will not be shown again
            </p>
            <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
              <code
                translate="no"
                className="block w-full overflow-x-auto rounded-md border border-line bg-surface px-3 py-2 text-xs text-ink"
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
                  <Check className="h-3.5 w-3.5 text-ok" aria-hidden="true" />
                ) : (
                  <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                )}
                <span>{copied ? "Copied" : "Copy key"}</span>
              </Button>
            </div>
          </Alert>
        ) : null}

        {error ? (
          <Alert variant="error">
            <p aria-live="polite">{error}</p>
          </Alert>
        ) : null}
        {message && !revealedKey ? (
          <Alert variant="ok">
            <p aria-live="polite">{message}</p>
          </Alert>
        ) : null}

        {keys.length > 0 ? (
          <ul className="divide-y divide-line rounded-lg border border-line">
            {keys.map((item) => (
              <li
                key={item.id}
                className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5 text-sm"
              >
                <div className="min-w-0 space-y-0.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-medium text-ink">{item.label}</span>
                    <Badge variant="ok" className="tabular-nums">
                      ••••{item.last4}
                    </Badge>
                  </div>
                  <p className="text-xs text-ink-muted tabular-nums">
                    Created {formatMailDate(item.created_at)}
                    {item.last_used_at
                      ? `, last used ${formatMailDate(item.last_used_at)}`
                      : ""}
                  </p>
                </div>

                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={isPending}
                  onClick={() => handleRevoke(item)}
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
