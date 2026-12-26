"use server";

import { redirect } from "next/navigation";
import { loginSchema } from "@/features/auth/schema";
import { getMissingSupabaseEnvNames } from "@/lib/env";
import { createServerSupabaseClient } from "@/lib/supabase/server";

export interface LoginFormState {
  error: string | null;
  email: string;
}

export async function signInAction(
  _prevState: LoginFormState,
  formData: FormData,
): Promise<LoginFormState> {
  const rawEmail = String(formData.get("email") ?? "");
  const rawPassword = String(formData.get("password") ?? "");

  const parsed = loginSchema.safeParse({
    email: rawEmail,
    password: rawPassword,
  });

  if (!parsed.success) {
    return {
      error: parsed.error.issues[0]?.message ?? "Check your email and password.",
      email: rawEmail.trim(),
    };
  }

  const supabase = await createServerSupabaseClient();
  if (!supabase) {
    const missing = getMissingSupabaseEnvNames();
    return {
      error: `Supabase is not configured yet. Missing in .env.local: ${missing.join(", ")}.`,
      email: parsed.data.email,
    };
  }

  const { error } = await supabase.auth.signInWithPassword({
    email: parsed.data.email,
    password: parsed.data.password,
  });

  if (error) {
    const message =
      error.message.toLowerCase().includes("invalid login credentials")
        ? "Email or password did not match. Double-check your details and try again."
        : error.message.toLowerCase().includes("email not confirmed")
          ? "This email account is not confirmed yet. Enable Auto Confirm or confirm it in Supabase."
          : "Could not sign in right now. Check your connection and Supabase settings.";

    return {
      error: message,
      email: parsed.data.email,
    };
  }

  redirect("/");
}

export async function signOutAction(): Promise<void> {
  const supabase = await createServerSupabaseClient();
  if (supabase) {
    await supabase.auth.signOut();
  }
  redirect("/login");
}
