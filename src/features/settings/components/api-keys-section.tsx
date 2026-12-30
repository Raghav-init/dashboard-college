"use client";

import { useActionState, useState, useTransition } from "react";
import { Check, Copy, ExternalLink, KeyRound, Trash2 } from "lucide-react";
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
  deleteApiKeyAction,
  saveApiKeyAction,
  type ActionResult,
} from "@/features/settings/actions";
import {
  API_KEY_PROVIDERS,
  API_KEY_PROVIDER_META,
  type ApiKeyProvider,
  type SavedApiKeyMeta,
} from "@/features/settings/types";

interface ApiKeysSectionProps {
  savedKeys: SavedApiKeyMeta[];
  encryptionConfigured: boolean;
}

const initialResult: ActionResult = { ok: false };

function ApiKeyRow({
  provider,
  saved,
  encryptionConfigured,
}: {
  provider: ApiKeyProvider;
  saved: SavedApiKeyMeta | undefined;
  encryptionConfigured: boolean;
}) {
  const meta = API_KEY_PROVIDER_META[provider];
  const { showToast } = useToast();
  const [state, formAction, isSaving] = useActionState(
    async (prev: ActionResult, formData: FormData) => {
      const res = await saveApiKeyAction(prev, formData);
      if (res.ok) showToast(res.message ?? `${meta.name} saved.`, "ok");
      else if (res.error) showToast(res.error, "error");
      return res;
    },
    initialResult,
  );
  const [inputValue, setInputValue] = useState("");
  const [copiedInput, setCopiedInput] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [isDeleting, startDelete] = useTransition();

  const handleCopyEntered = async () => {
    const trimmed = inputValue.trim();
    if (!trimmed) return;
    try {
      await navigator.clipboard.writeText(trimmed);
      setCopiedInput(true);
      showToast(`${meta.name} copied.`, "ok");
      window.setTimeout(() => setCopiedInput(false), 1800);
    } catch {
      setDeleteError("Could not copy automatically.");
      showToast("Could not copy automatically.", "error");
    }
  };

  return (
    <div className="space-y-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)]/40 p-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="space-y-1">
          <p className="text-[14px] font-semibold text-[var(--text-primary)]">
            {meta.name}
          </p>
          <p className="type-t4 text-xs">{meta.description}</p>
          <p className="text-xs text-[var(--text-muted)]">
            <a
              href={meta.keyUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 font-medium text-[var(--accent)] underline-offset-2 hover:underline"
            >
              <span>{meta.keyUrlLabel}</span>
              <ExternalLink className="h-3 w-3" aria-hidden="true" />
            </a>
            <span className="ml-1.5">— {meta.keyTip}</span>
          </p>
        </div>
        {saved ? (
          <Badge variant="ok">••••{saved.last4}</Badge>
        ) : (
          <Badge variant="neutral">Not added</Badge>
        )}
      </div>

      <form
        action={(formData) => {
          formAction(formData);
          setInputValue("");
        }}
        className="flex flex-col gap-2 sm:flex-row"
      >
        <input type="hidden" name="provider" value={provider} />
        <Label htmlFor={`key-${provider}`} className="sr-only">
          {meta.name}
        </Label>
        <Input
          id={`key-${provider}`}
          name="apiKey"
          type="password"
          autoComplete="off"
          autoCapitalize="none"
          spellCheck={false}
          value={inputValue}
          onChange={(event) => setInputValue(event.target.value)}
          placeholder={saved ? "Paste new key to replace…" : `${meta.placeholder}…`}
          disabled={!encryptionConfigured || isSaving || isDeleting}
          required
        />
        <div className="flex shrink-0 flex-wrap gap-2">
          {inputValue.trim().length > 0 ? (
            <Button
              type="button"
              variant="outline"
              size="sm"
              aria-label={`Copy entered ${meta.name}`}
              onClick={() => void handleCopyEntered()}
              disabled={isSaving || isDeleting}
            >
              {copiedInput ? (
                <Check
                  className="h-3.5 w-3.5 text-emerald-500"
                  aria-hidden="true"
                />
              ) : (
                <Copy className="h-3.5 w-3.5" aria-hidden="true" />
              )}
              <span>{copiedInput ? "Copied" : "Copy"}</span>
            </Button>
          ) : null}
          <Button
            type="submit"
            size="sm"
            variant={saved ? "outline" : "default"}
            disabled={!encryptionConfigured || isSaving || isDeleting}
          >
            {isSaving ? "Saving…" : saved ? "Replace" : "Save key"}
          </Button>
          {saved ? (
            <Button
              type="button"
              variant="ghost"
              size="icon"
              aria-label={`Delete saved ${meta.name}`}
              disabled={isSaving || isDeleting}
              className="text-[var(--text-muted)] hover:text-rose-600 dark:hover:text-rose-400"
              onClick={() => {
                if (
                  typeof window !== "undefined" &&
                  !window.confirm(`Delete your saved ${meta.name}?`)
                ) {
                  return;
                }
                setDeleteError(null);
                startDelete(async () => {
                  const res = await deleteApiKeyAction(provider);
                  if (!res.ok) {
                    setDeleteError(res.error ?? "Could not delete key.");
                    showToast(res.error ?? "Could not delete key.", "error");
                  } else {
                    showToast(res.message ?? "Key deleted.", "ok");
                  }
                });
              }}
            >
              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
            </Button>
          ) : null}
        </div>
      </form>

      {state.error ? (
        <p role="alert" className="text-xs text-rose-600 dark:text-rose-400">
          {state.error}
        </p>
      ) : null}
      {deleteError ? (
        <p role="alert" className="text-xs text-rose-600 dark:text-rose-400">
          {deleteError}
        </p>
      ) : null}
    </div>
  );
}

export function ApiKeysSection({
  savedKeys,
  encryptionConfigured,
}: ApiKeysSectionProps) {
  const byProvider = new Map(savedKeys.map((item) => [item.provider, item]));

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center gap-2.5">
          <span className="flex h-8 w-8 items-center justify-center rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-primary)]">
            <KeyRound className="h-4 w-4" aria-hidden="true" />
          </span>
          <div>
            <CardTitle>Personal API keys</CardTitle>
            <CardDescription className="text-xs">
              AES-256-GCM encrypted server-side; only the last 4 characters are
              ever shown.
            </CardDescription>
          </div>
        </div>
      </CardHeader>

      <CardContent className="space-y-3">
        {!encryptionConfigured ? (
          <Alert variant="warning">
            <p className="font-medium text-amber-700 dark:text-amber-400">
              Server encryption key missing
            </p>
            <p className="mt-1 text-xs text-[var(--text-secondary)]">
              Add a 32-byte{" "}
              <code className="font-mono text-[var(--text-primary)]">
                ENCRYPTION_KEY
              </code>{" "}
              to <code className="font-mono text-[var(--text-primary)]">.env.local</code>{" "}
              and Render environment variables.
            </p>
          </Alert>
        ) : null}

        {API_KEY_PROVIDERS.map((provider) => (
          <ApiKeyRow
            key={provider}
            provider={provider}
            saved={byProvider.get(provider)}
            encryptionConfigured={encryptionConfigured}
          />
        ))}
      </CardContent>
    </Card>
  );
}
