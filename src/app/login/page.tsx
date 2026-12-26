import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { LayoutGrid, AlertTriangle } from "lucide-react";
import { Alert } from "@/components/ui/alert";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { LoginForm } from "@/features/auth/components/login-form";
import { getMissingSupabaseEnvNames, isSupabaseConfigured } from "@/lib/env";
import { createServerSupabaseClient } from "@/lib/supabase/server";

export const metadata: Metadata = {
  title: "Sign in",
};

export const dynamic = "force-dynamic";

export default async function LoginPage() {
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

  const missingVars = getMissingSupabaseEnvNames();

  return (
    <main className="flex min-h-screen flex-col items-center justify-center px-4 py-10">
      <div className="w-full max-w-sm space-y-6">
        <div className="flex flex-col items-center gap-3 text-center">
          <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-accent text-white">
            <LayoutGrid className="h-5 w-5" aria-hidden="true" />
          </span>
          <div className="space-y-1">
            <h1 className="text-2xl font-semibold tracking-tight text-ink">
              College Dashboard
            </h1>
            <p className="text-sm text-ink-muted">
              Private workspace. Sign in with your account.
            </p>
          </div>
        </div>

        <Card>
          <CardHeader className="pb-4">
            <CardTitle>Sign in</CardTitle>
            <CardDescription>
              Public sign-up is disabled. Use the account you created in
              Supabase.
            </CardDescription>
          </CardHeader>

          <CardContent className="space-y-4">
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
                      docs/STAGE1.md
                    </code>{" "}
                    for steps.
                  </p>
                </div>
              </Alert>
            ) : null}

            <LoginForm disabled={!configured} />
          </CardContent>
        </Card>
      </div>
    </main>
  );
}
