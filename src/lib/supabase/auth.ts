import { cache } from "react";
import { createServerSupabaseClient } from "@/lib/supabase/server";

/**
 * Per-request deduplicated user lookup.
 * Safe across Server Components inside a single render pass.
 */
export const getCurrentUser = cache(async () => {
  const supabase = await createServerSupabaseClient();
  if (!supabase) {
    return null;
  }

  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();

  if (error || !user) {
    return null;
  }

  return user;
});
