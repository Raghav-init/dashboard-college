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
    <main className="relative flex min-h-screen flex-col items-center justify-center px-4 py-10">
      <div className="absolute top-4 right-4">
        <ThemeToggle variant="icon" />
      </div>
      <div className="w-full max-w-sm space-y-6">
        <div className="flex flex-col items-center gap-3 text-center">
          <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-accent-solid text-white">
            <LayoutGrid className="h-5 w-5" aria-hidden="true" />
          </span>
          <div className="space-y-1">
            <h1 className="text-2xl font-semibold tracking-tight text-ink">
              College Dashboard
            </h1>
            <p className="text-sm text-ink-muted">
              Open-source college workspace with your own data and API keys.
            </p>
          </div>
        </div>

        <Card>
          <CardHeader className="pb-4">
            <CardTitle>Sign in or create an account</CardTitle>
            <CardDescription>
              Uses Google only for your basic profile and email. We never ask
              for Gmail permission here.
            </CardDescription>
          </CardHeader>

          <CardContent className="space-y-4">
            {params.deleted === "1" ? (
              <Alert variant="ok">
                Your account and dashboard data have been deleted.
              </Alert>
            ) : null}

            {!configured ? (
              <Alert variant="warning" className="flex items-start gap-2.5">
                <AlertTriangle
                  className="mt-0.5 h-4 w-4 shrink-0 text-warning"
                  aria-hidden="true"
                />
                <div className="space-y-1">
                  <p className="font-medium text-warning">
                    Supabase setup needed
                  </p>
                  <p className="text-xs leading-relaxed text-ink-muted">
                    Add {missingVars.join(" and ")} to{" "}
                    <code className="rounded bg-surface px-1 py-0.5 text-ink">
                      .env.local
                    </code>
                    , then restart the app. See{" "}
                    <code className="rounded bg-surface px-1 py-0.5 text-ink">
                      README.md
                    </code>{" "}
                    for setup steps.
                  </p>
                </div>
              </Alert>
            ) : null}

            <GoogleSignInButton
              disabled={!configured}
              initialError={callbackError}
            />

            <p className="text-center text-xs leading-relaxed text-ink-muted">
              By continuing, you agree to how your data is handled in our{" "}
              <Link
                href="/privacy"
                className="font-medium text-accent underline-offset-2 hover:underline"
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
