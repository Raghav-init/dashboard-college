"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { getAppUrl, getMissingSupabaseEnvNames } from "@/lib/env";
import { createServerSupabaseClient } from "@/lib/supabase/server";

export interface GoogleSignInState {
  error: string | null;
}

export async function signInWithGoogleAction(
  _prevState: GoogleSignInState,
): Promise<GoogleSignInState> {
  void _prevState;
  const supabase = await createServerSupabaseClient();
  if (!supabase) {
    const missing = getMissingSupabaseEnvNames();
    return {
      error: `Supabase is not configured yet. Missing: ${missing.join(", ")}.`,
    };
  }

  const headerStore = await headers();
  const originHeader = headerStore.get("origin");
  const baseUrl = getAppUrl(originHeader ?? undefined);

  const { data, error } = await supabase.auth.signInWithOAuth({
    provider: "google",
    options: {
      redirectTo: `${baseUrl}/auth/callback`,
      scopes: "openid email profile",
      queryParams: {
        prompt: "select_account",
      },
    },
  });

  if (error || !data.url) {
    return {
      error:
        "Could not start Google sign-in. Confirm Google provider is enabled in Supabase Authentication.",
    };
  }

  redirect(data.url);
}

export async function signOutAction(): Promise<void> {
  const supabase = await createServerSupabaseClient();
  if (supabase) {
    await supabase.auth.signOut();
  }
  redirect("/login");
}
