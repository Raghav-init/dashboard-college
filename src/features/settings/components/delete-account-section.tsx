"use client";

import { useActionState } from "react";
import Link from "next/link";
import { AlertTriangle, Trash2 } from "lucide-react";
import { Alert } from "@/components/ui/alert";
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
  deleteAccountAction,
  type ActionResult,
} from "@/features/settings/actions";

interface DeleteAccountSectionProps {
  configured: boolean;
}

const initialResult: ActionResult = { ok: false };

export function DeleteAccountSection({
  configured,
}: DeleteAccountSectionProps) {
  const [state, formAction, isPending] = useActionState(
    deleteAccountAction,
    initialResult,
  );

  return (
    <Card className="border-danger/30">
      <CardHeader>
        <div className="flex items-center gap-2.5">
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-danger-soft text-danger">
            <AlertTriangle className="h-4 w-4" aria-hidden="true" />
          </span>
          <CardTitle>Delete my account and data</CardTitle>
        </div>
        <CardDescription>
          Permanently deletes your login, alerts, saved API keys, Gmail sync
          tokens, settings, and any uploaded files. This cannot be undone. Read
          more on the{" "}
          <Link
            href="/privacy"
            className="font-medium text-accent underline-offset-2 hover:underline"
          >
            Privacy page
          </Link>
          .
        </CardDescription>
      </CardHeader>

      <CardContent className="space-y-4">
        {!configured ? (
          <Alert variant="warning">
            <p className="font-medium text-warning">
              Server secret missing for account deletion
            </p>
            <p className="mt-1 text-xs leading-relaxed text-ink-muted">
              Add{" "}
              <code className="text-ink">SUPABASE_SERVICE_ROLE_KEY</code> to{" "}
              <code className="text-ink">.env.local</code> (and Render
              Environment) to enable self-service account deletion.
            </p>
          </Alert>
        ) : null}

        {state.error ? <Alert variant="error">{state.error}</Alert> : null}

        <form action={formAction} className="space-y-3">
          <div className="space-y-1.5">
            <Label htmlFor="delete-confirmation">
              Type <strong>DELETE</strong> to confirm
            </Label>
            <Input
              id="delete-confirmation"
              name="confirmation"
              placeholder="DELETE"
              autoComplete="off"
              spellCheck={false}
              disabled={!configured || isPending}
              required
            />
          </div>

          <Button
            type="submit"
            variant="danger"
            disabled={!configured || isPending}
          >
            <Trash2 className="h-4 w-4" aria-hidden="true" />
            <span>
              {isPending ? "Deleting account…" : "Delete my account and data"}
            </span>
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}
