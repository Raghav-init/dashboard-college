import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { AlertTriangle, LayoutGrid } from "lucide-react";
import { ThemeToggle } from "@/components/theme-toggle";
import { Alert } from "@/components/ui/alert";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { GoogleSignInButton } from "@/features/auth/components/google-sign-in-button";
import { getMissingSupabaseEnvNames, isSupabaseConfigured } from "@/lib/env";
import { createServerSupabaseClient } from "@/lib/supabase/server";

export const metadata: Metadata = {
  title: "Sign in",
};

export const dynamic = "force-dynamic";

interface LoginPageProps {
  searchParams: Promise<{ error?: string; deleted?: string }>;
}

export default async function LoginPage({ searchParams }: LoginPageProps) {
  const configured = isSupabaseConfigured();

  if (configured) {
    const supabase = await createServerSupabaseClient();
    if (supabase) {
      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (user) {
        redirect("/");
      }
    }
  }

  const params = await searchParams;
  const missingVars = getMissingSupabaseEnvNames();
  const callbackError =
    params.error === "oauth"
      ? "Google sign-in did not finish. Please try again."
      : params.error === "config"
        ? "Supabase is not configured yet. Add the required environment variables and restart."
        : null;

  return (
    <main className="relative flex min-h-dvh flex-col items-center justify-center overflow-hidden bg-[var(--bg-canvas)] px-4 py-10">
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-0"
      >
        <div className="canvas-ambient absolute inset-0" />
        <div className="canvas-dots absolute inset-0" />
      </div>

      <div className="absolute top-4 right-4 z-10">
        <ThemeToggle variant="icon" />
      </div>

      <div className="relative z-10 w-full max-w-sm space-y-6">
        <div className="flex flex-col items-center gap-3 text-center">
          <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-[var(--cta-primary-bg)] text-[var(--cta-primary-text)] shadow-sm">
            <LayoutGrid className="h-5 w-5" aria-hidden="true" />
          </span>
          <div className="space-y-1">
            <h1 className="type-t2">College Dashboard</h1>
            <p className="type-t4">
              Your open-source academic workspace.
            </p>
          </div>
        </div>

        <Card>
          <CardHeader className="pb-4">
            <CardTitle>Sign in</CardTitle>
            <CardDescription>
              Basic profile and email only — no Gmail permission requested.
            </CardDescription>
          </CardHeader>

          <CardContent className="space-y-4">
            {params.deleted === "1" ? (
              <Alert variant="ok">
                Account and dashboard data deleted.
              </Alert>
            ) : null}

            {!configured ? (
              <Alert variant="warning" className="flex items-start gap-2.5">
                <AlertTriangle
                  className="mt-0.5 h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400"
                  aria-hidden="true"
                />
                <div className="space-y-1">
                  <p className="font-medium text-amber-700 dark:text-amber-400">
                    Supabase setup needed
                  </p>
                  <p className="text-xs leading-relaxed text-[var(--text-secondary)]">
                    Add {missingVars.join(" and ")} to{" "}
                    <code className="rounded bg-[var(--bg-elevated)] px-1 py-0.5 font-mono text-[var(--text-primary)]">
                      .env.local
                    </code>{" "}
                    and restart.
                  </p>
                </div>
              </Alert>
            ) : null}

            <GoogleSignInButton
              disabled={!configured}
              initialError={callbackError}
            />

            <p className="text-center text-xs leading-relaxed text-[var(--text-muted)]">
              By continuing, you agree to our{" "}
              <Link
                href="/privacy"
                className="font-medium text-[var(--accent)] underline-offset-2 hover:underline"
              >
                Privacy policy
              </Link>
              .
            </p>
          </CardContent>
        </Card>
      </div>
    </main>
  );
}
