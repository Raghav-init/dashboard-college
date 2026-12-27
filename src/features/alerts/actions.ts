"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createServerSupabaseClient } from "@/lib/supabase/server";

const alertIdSchema = z.string().uuid("Invalid alert ID.");

export interface ResolveAlertResult {
  ok: boolean;
  error?: string;
}

export async function resolveAlertAction(
  alertId: string,
): Promise<ResolveAlertResult> {
  const parsed = alertIdSchema.safeParse(alertId);
  if (!parsed.success) {
    return { ok: false, error: "Could not identify that alert." };
  }

  const supabase = await createServerSupabaseClient();
  if (!supabase) {
    return {
      ok: false,
      error: "Supabase is not configured. Check your .env.local values.",
    };
  }

  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();

  if (userError || !user) {
    return { ok: false, error: "Sign in again to update alerts." };
  }

  const { error } = await supabase
    .from("app_alerts")
    .update({
      is_resolved: true,
      resolved_at: new Date().toISOString(),
    })
    .eq("id", parsed.data)
    .eq("user_id", user.id);

  if (error) {
    return {
      ok: false,
      error: "Could not mark this alert as resolved. Please try again.",
    };
  }

  revalidatePath("/", "layout");
  return { ok: true };
}
