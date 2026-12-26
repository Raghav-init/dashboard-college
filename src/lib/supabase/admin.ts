import { createClient } from "@supabase/supabase-js";
import { getPublicSupabaseEnv, getServiceRoleKey } from "@/lib/env";

/**
 * Server-only admin client using SUPABASE_SERVICE_ROLE_KEY.
 * This bypasses Row Level Security (RLS). Only call it from server code
 * AFTER authenticating the caller (e.g., deleting the signed-in user's own
 * account/storage files, or resolving a user via a verified hashed sync token).
 */
export function createAdminSupabaseClient() {
  const publicEnv = getPublicSupabaseEnv();
  const serviceRoleKey = getServiceRoleKey();

  if (!publicEnv || !serviceRoleKey) {
    return null;
  }

  return createClient(publicEnv.url, serviceRoleKey, {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
    },
  });
}
