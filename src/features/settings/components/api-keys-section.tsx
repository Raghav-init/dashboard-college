"use client";

import { useActionState, useState, useTransition } from "react";
import { KeyRound, Trash2 } from "lucide-react";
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
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [deleteMessage, setDeleteMessage] = useState<string | null>(null);
  const [isDeleting, startDelete] = useTransition();

  return (
    <div className="space-y-3 rounded-lg border border-line bg-canvas/50 p-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="space-y-0.5">
          <p className="text-sm font-medium text-ink">{meta.name}</p>
          <p className="text-xs leading-relaxed text-ink-muted">
            {meta.description}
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

      <form action={formAction} className="flex flex-col gap-2 sm:flex-row">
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
          placeholder={saved ? "Paste a new key to replace…" : `${meta.placeholder}…`}
          disabled={!encryptionConfigured || isSaving || isDeleting}
          required
        />
        <div className="flex shrink-0 gap-2">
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
  const byProvider = new Map(savedKeys.map((item) => [item.provider, item]));

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center gap-2.5">
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-accent-soft text-accent">
            <KeyRound className="h-4 w-4" aria-hidden="true" />
          </span>
          <CardTitle>Personal API keys</CardTitle>
        </div>
        <CardDescription>
          Keys are encrypted on the server before saving and decrypted only when
          needed on the server. Full keys are never sent back to your browser.
          The app never falls back to the site owner&apos;s keys.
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
