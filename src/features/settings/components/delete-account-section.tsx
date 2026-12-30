"use client";

import { useActionState } from "react";
import Link from "next/link";
import { AlertTriangle, ShieldCheck, Trash2 } from "lucide-react";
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
    <div className="space-y-5">
      <Card>
        <CardHeader className="pb-4">
          <div className="flex items-center gap-2.5">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-primary)]">
              <ShieldCheck className="h-4 w-4" aria-hidden="true" />
            </span>
            <div>
              <CardTitle>Privacy &amp; data</CardTitle>
              <CardDescription className="text-xs">
                Review what is stored, encrypted, and sent to AI providers.
              </CardDescription>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          <Link
            href="/privacy"
            className="inline-flex h-8 items-center rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 text-xs font-medium text-[var(--text-primary)] transition-colors hover:border-[var(--border-hover)] hover:bg-[var(--bg-elevated)]"
          >
            Read privacy policy
          </Link>
        </CardContent>
      </Card>

      <Card className="border-rose-200 dark:border-rose-500/30">
        <CardHeader>
          <div className="flex items-center gap-2.5">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg border border-rose-200 bg-rose-50 text-rose-700 dark:border-rose-500/25 dark:bg-rose-500/15 dark:text-rose-400">
              <AlertTriangle className="h-4 w-4" aria-hidden="true" />
            </span>
            <div>
              <CardTitle className="text-rose-700 dark:text-rose-400">
                Delete my account and data
              </CardTitle>
              <CardDescription className="text-xs">
                Permanently removes your login, keys, tokens, emails, syllabus,
                timetable, tasks, and exams. This cannot be undone.
              </CardDescription>
            </div>
          </div>
        </CardHeader>

        <CardContent className="space-y-4">
          {!configured ? (
            <Alert variant="warning">
              <p className="font-medium text-amber-700 dark:text-amber-400">
                Server secret missing
              </p>
              <p className="mt-1 text-xs text-[var(--text-secondary)]">
                Add{" "}
                <code className="font-mono text-[var(--text-primary)]">
                  SUPABASE_SERVICE_ROLE_KEY
                </code>{" "}
                to <code className="font-mono text-[var(--text-primary)]">.env.local</code>{" "}
                and Render Environment to enable deletion.
              </p>
            </Alert>
          ) : null}

          {state.error ? <Alert variant="error">{state.error}</Alert> : null}

          <form action={formAction} className="space-y-3">
            <div className="space-y-1.5">
              <Label htmlFor="delete-confirmation">
                Type <strong className="font-mono">DELETE</strong> to confirm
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
                {isPending ? "Deleting…" : "Delete my account and data"}
              </span>
            </Button>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
