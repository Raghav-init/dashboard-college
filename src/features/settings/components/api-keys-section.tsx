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
  const [state, formAction, isSaving] = useActionState(
    saveApiKeyAction,
    initialResult,
  );
  const { showToast } = useToast();
  const [inputValue, setInputValue] = useState("");
  const [copiedInput, setCopiedInput] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [deleteMessage, setDeleteMessage] = useState<string | null>(null);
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
      setDeleteError("Could not copy automatically. Copy the key manually.");
      showToast("Could not copy automatically.", "error");
    }
  };

  return (
    <div className="space-y-3 rounded-lg border border-line bg-canvas/50 p-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="space-y-1">
          <p className="text-sm font-medium text-ink">{meta.name}</p>
          <p className="text-xs leading-relaxed text-ink-muted">
            {meta.description}
          </p>
          <p className="text-xs text-ink-muted">
            <a
              href={meta.keyUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 font-medium text-accent underline-offset-2 hover:text-accent-hover hover:underline"
            >
              <span>{meta.keyUrlLabel}</span>
              <ExternalLink className="h-3 w-3" aria-hidden="true" />
            </a>
            <span className="ml-1.5">— {meta.keyTip}</span>
          </p>
        </div>
        {saved ? (
          <Badge variant="ok" className="tabular-nums">
            Saved (••••{saved.last4})
          </Badge>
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
          placeholder={saved ? "Paste a new key to replace…" : `${meta.placeholder}…`}
          disabled={!encryptionConfigured || isSaving || isDeleting}
          required
        />
        <div className="flex shrink-0 flex-wrap gap-2">
          {inputValue.trim().length > 0 ? (
            <Button
              type="button"
              variant="outline"
              aria-label={`Copy entered ${meta.name}`}
              onClick={() => void handleCopyEntered()}
              disabled={isSaving || isDeleting}
            >
              {copiedInput ? (
                <Check className="h-3.5 w-3.5 text-ok" aria-hidden="true" />
              ) : (
                <Copy className="h-3.5 w-3.5" aria-hidden="true" />
              )}
              <span>{copiedInput ? "Copied" : "Copy"}</span>
            </Button>
          ) : null}
          <Button
            type="submit"
            disabled={!encryptionConfigured || isSaving || isDeleting}
          >
            {isSaving ? "Saving…" : saved ? "Replace key" : "Save key"}
          </Button>
          {saved ? (
            <Button
              type="button"
              variant="outline"
              aria-label={`Delete saved ${meta.name}`}
              disabled={isSaving || isDeleting}
              onClick={() => {
                if (
                  typeof window !== "undefined" &&
                  !window.confirm(`Delete your saved ${meta.name}?`)
                ) {
                  return;
                }
                setDeleteError(null);
                setDeleteMessage(null);
                startDelete(async () => {
                  const res = await deleteApiKeyAction(provider);
                  if (!res.ok) {
                    setDeleteError(res.error ?? "Could not delete key.");
                  } else {
                    setDeleteMessage(res.message ?? "Key deleted.");
                  }
                });
              }}
            >
              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{isDeleting ? "Deleting…" : "Delete"}</span>
            </Button>
          ) : null}
        </div>
      </form>

      {state.error ? (
        <p role="alert" aria-live="polite" className="text-xs text-danger">
          {state.error}
        </p>
      ) : null}
      {state.ok && state.message ? (
        <p role="status" aria-live="polite" className="text-xs text-ok">
          {state.message}
        </p>
      ) : null}
      {deleteError ? (
        <p role="alert" aria-live="polite" className="text-xs text-danger">
          {deleteError}
        </p>
      ) : null}
      {deleteMessage ? (
        <p role="status" aria-live="polite" className="text-xs text-ok">
          {deleteMessage}
        </p>
      ) : null}
    </div>
  );
}

export function ApiKeysSection({
  savedKeys,
  encryptionConfigured,
}: ApiKeysSectionProps) {
  const { showToast } = useToast();
  const byProvider = new Map(savedKeys.map((item) => [item.provider, item]));
  const [copiedUrl, setCopiedUrl] = useState(false);

  const handleCopySettingsUrl = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopiedUrl(true);
      showToast("Settings link copied.", "ok");
      window.setTimeout(() => setCopiedUrl(false), 1800);
    } catch {
      showToast("Could not copy link.", "error");
    }
  };

  return (
    <Card>
      <CardHeader>
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-accent-soft text-accent">
              <KeyRound className="h-4 w-4" aria-hidden="true" />
            </span>
            <CardTitle>Personal API keys</CardTitle>
          </div>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => void handleCopySettingsUrl()}
          >
            {copiedUrl ? (
              <Check className="h-3.5 w-3.5 text-ok" aria-hidden="true" />
            ) : (
              <Copy className="h-3.5 w-3.5" aria-hidden="true" />
            )}
            <span>{copiedUrl ? "Link copied" : "Copy Settings link"}</span>
          </Button>
        </div>
        <CardDescription>
          Keys are encrypted on the server before saving and decrypted only when
          needed on the server. Saved keys only show their last 4 characters for
          security—use the provider links below to create or manage a key, then
          paste it back into this tab.
        </CardDescription>
      </CardHeader>

      <CardContent className="space-y-3">
        {!encryptionConfigured ? (
          <Alert variant="warning">
            <p className="font-medium text-warning">
              Server encryption key is not set
            </p>
            <p className="mt-1 text-xs leading-relaxed text-ink-muted">
              Add a 32-byte <code className="text-ink">ENCRYPTION_KEY</code> to{" "}
              <code className="text-ink">.env.local</code> (and Render
              Environment) before saving personal API keys.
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
