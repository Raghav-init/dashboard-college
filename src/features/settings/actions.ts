"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import {
  apiKeyProviderSchema,
  deleteAccountSchema,
  saveApiKeySchema,
  weatherSettingsSchema,
} from "@/features/settings/schema";
import { encryptSecret } from "@/lib/crypto";
import { getEncryptionKeyBuffer } from "@/lib/env";
import { createAdminSupabaseClient } from "@/lib/supabase/admin";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { generateProjectApiKey, generateSyncToken } from "@/lib/tokens";
import { z } from "zod";

export interface ActionResult {
  ok: boolean;
  message?: string;
  error?: string;
}

export interface SyncTokenActionResult extends ActionResult {
  rawToken?: string;
  last4?: string;
}

export async function saveApiKeyAction(
  _prevState: ActionResult,
  formData: FormData,
): Promise<ActionResult> {
  const parsed = saveApiKeySchema.safeParse({
    provider: formData.get("provider"),
    apiKey: formData.get("apiKey"),
  });

  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Check the API key and try again.",
    };
  }

  const keyBuffer = getEncryptionKeyBuffer();
  if (!keyBuffer) {
    return {
      ok: false,
      error:
        "Server ENCRYPTION_KEY is missing or invalid. Ask the site host to set a 32-byte ENCRYPTION_KEY.",
    };
  }

  const supabase = await createServerSupabaseClient();
  if (!supabase) {
    return { ok: false, error: "Supabase is not configured." };
  }

  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();
  if (userError || !user) {
    return { ok: false, error: "Sign in again to save API keys." };
  }

  let encrypted;
  try {
    encrypted = encryptSecret(parsed.data.apiKey, keyBuffer);
  } catch {
    return {
      ok: false,
      error: "Could not encrypt the key. Please try again.",
    };
  }

  const { error } = await supabase.from("user_api_keys").upsert(
    {
      user_id: user.id,
      provider: parsed.data.provider,
      ciphertext: encrypted.ciphertext,
      iv: encrypted.iv,
      auth_tag: encrypted.authTag,
      key_version: encrypted.keyVersion,
      last4: encrypted.last4,
      updated_at: new Date().toISOString(),
    },
    { onConflict: "user_id,provider" },
  );

  if (error) {
    return {
      ok: false,
      error:
        "Could not save your key. Confirm migration 0002_stage1_multiuser_settings.sql has been run.",
    };
  }

  revalidatePath("/settings");
  return {
    ok: true,
    message: `Saved encrypted key ending in ${encrypted.last4}.`,
  };
}

export async function deleteApiKeyAction(
  providerInput: string,
): Promise<ActionResult> {
  const parsed = apiKeyProviderSchema.safeParse(providerInput);
  if (!parsed.success) {
    return { ok: false, error: "Unknown provider." };
  }

  const supabase = await createServerSupabaseClient();
  if (!supabase) {
    return { ok: false, error: "Supabase is not configured." };
  }

  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();
  if (userError || !user) {
    return { ok: false, error: "Sign in again to delete API keys." };
  }

  const { error } = await supabase
    .from("user_api_keys")
    .delete()
    .eq("user_id", user.id)
    .eq("provider", parsed.data);

  if (error) {
    return { ok: false, error: "Could not delete the key. Please try again." };
  }

  revalidatePath("/settings");
  return { ok: true, message: "Key deleted." };
}

export async function generateSyncTokenAction(): Promise<SyncTokenActionResult> {
  const supabase = await createServerSupabaseClient();
  if (!supabase) {
    return { ok: false, error: "Supabase is not configured." };
  }

  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();
  if (userError || !user) {
    return { ok: false, error: "Sign in again to create a sync token." };
  }

  // Revoke any existing active token before creating a new one
  const nowIso = new Date().toISOString();
  const { error: revokeError } = await supabase
    .from("user_sync_tokens")
    .update({ revoked_at: nowIso })
    .eq("user_id", user.id)
    .is("revoked_at", null);

  if (revokeError) {
    return {
      ok: false,
      error:
        "Could not rotate your sync token. Confirm migration 0002_stage1_multiuser_settings.sql has been run.",
    };
  }

  const generated = generateSyncToken();
  const { error: insertError } = await supabase
    .from("user_sync_tokens")
    .insert({
      user_id: user.id,
      token_hash: generated.tokenHash,
      last4: generated.last4,
    });

  if (insertError) {
    return {
      ok: false,
      error: "Could not save your new sync token hash. Please try again.",
    };
  }

  revalidatePath("/settings");
  return {
    ok: true,
    rawToken: generated.rawToken,
    last4: generated.last4,
    message: "New sync token created. Copy it now—it will not be shown again.",
  };
}

export async function revokeSyncTokenAction(): Promise<ActionResult> {
  const supabase = await createServerSupabaseClient();
  if (!supabase) {
    return { ok: false, error: "Supabase is not configured." };
  }

  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();
  if (userError || !user) {
    return { ok: false, error: "Sign in again to revoke your sync token." };
  }

  const { error } = await supabase
    .from("user_sync_tokens")
    .update({ revoked_at: new Date().toISOString() })
    .eq("user_id", user.id)
    .is("revoked_at", null);

  if (error) {
    return {
      ok: false,
      error: "Could not revoke your sync token. Please try again.",
    };
  }

  revalidatePath("/settings");
  return { ok: true, message: "Sync token revoked." };
}

export async function generateProjectApiKeyAction(
  labelInput: string,
): Promise<SyncTokenActionResult> {
  const labelCheck = z
    .string()
    .trim()
    .min(1, "Enter a short label (for example, Portfolio).")
    .max(80, "Label must be 80 characters or fewer.")
    .safeParse(labelInput);

  if (!labelCheck.success) {
    return {
      ok: false,
      error: labelCheck.error.issues[0]?.message ?? "Enter a key label.",
    };
  }

  const supabase = await createServerSupabaseClient();
  if (!supabase) {
    return { ok: false, error: "Supabase is not configured." };
  }

  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();
  if (userError || !user) {
    return { ok: false, error: "Sign in again to create an API key." };
  }

  const generated = generateProjectApiKey();
  const { error } = await supabase.from("user_project_api_keys").insert({
    user_id: user.id,
    label: labelCheck.data,
    token_hash: generated.tokenHash,
    last4: generated.last4,
  });

  if (error) {
    return {
      ok: false,
      error:
        "Could not create API key. Confirm migration 0011_stage6_api_keys.sql has been run.",
    };
  }

  revalidatePath("/settings");
  return {
    ok: true,
    rawToken: generated.rawToken,
    last4: generated.last4,
    message: "Project API key created. Copy it now—it will not be shown again.",
  };
}

export async function revokeProjectApiKeyAction(
  keyId: string,
): Promise<ActionResult> {
  const parsed = z.string().uuid("Invalid key ID.").safeParse(keyId);
  if (!parsed.success) {
    return { ok: false, error: "Invalid key ID." };
  }

  const supabase = await createServerSupabaseClient();
  if (!supabase) {
    return { ok: false, error: "Supabase is not configured." };
  }

  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();
  if (userError || !user) {
    return { ok: false, error: "Sign in again to revoke an API key." };
  }

  const { error } = await supabase
    .from("user_project_api_keys")
    .update({ revoked_at: new Date().toISOString() })
    .eq("id", parsed.data)
    .eq("user_id", user.id);

  if (error) {
    return { ok: false, error: "Could not revoke API key." };
  }

  revalidatePath("/settings");
  return { ok: true, message: "Project API key revoked." };
}

export async function saveWeatherSettingsAction(
  _prevState: ActionResult,
  formData: FormData,
): Promise<ActionResult> {
  const parsed = weatherSettingsSchema.safeParse({
    label: String(formData.get("label") ?? ""),
    latitude: String(formData.get("latitude") ?? ""),
    longitude: String(formData.get("longitude") ?? ""),
    timezone: String(formData.get("timezone") ?? ""),
  });

  if (!parsed.success) {
    return {
      ok: false,
      error:
        parsed.error.issues[0]?.message ?? "Check your location values and try again.",
    };
  }

  const supabase = await createServerSupabaseClient();
  if (!supabase) {
    return { ok: false, error: "Supabase is not configured." };
  }

  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();
  if (userError || !user) {
    return { ok: false, error: "Sign in again to save settings." };
  }

  const { error } = await supabase.from("user_settings").upsert(
    {
      user_id: user.id,
      weather_location_label: parsed.data.label,
      weather_latitude: parsed.data.latitude,
      weather_longitude: parsed.data.longitude,
      timezone: parsed.data.timezone,
      updated_at: new Date().toISOString(),
    },
    { onConflict: "user_id" },
  );

  if (error) {
    return {
      ok: false,
      error:
        "Could not save your location and timezone. Confirm migrations 0002 and 0003 have been run.",
    };
  }

  revalidatePath("/settings");
  revalidatePath("/timetable");
  revalidatePath("/");
  return { ok: true, message: "Location and timezone saved." };
}

export async function deleteAccountAction(
  _prevState: ActionResult,
  formData: FormData,
): Promise<ActionResult> {
  const parsed = deleteAccountSchema.safeParse({
    confirmation: String(formData.get("confirmation") ?? ""),
  });

  if (!parsed.success) {
    return {
      ok: false,
      error:
        parsed.error.issues[0]?.message ??
        'Type "DELETE" in capital letters to confirm.',
    };
  }

  const supabase = await createServerSupabaseClient();
  if (!supabase) {
    return { ok: false, error: "Supabase is not configured." };
  }

  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();
  if (userError || !user) {
    return { ok: false, error: "Sign in again before deleting your account." };
  }

  const admin = createAdminSupabaseClient();
  if (!admin) {
    return {
      ok: false,
      error:
        "Account deletion is unavailable because SUPABASE_SERVICE_ROLE_KEY is not set on the server.",
    };
  }

  // Remove all stored files belonging to this user across all storage buckets (including nested folders).
  const { data: buckets } = await admin.storage.listBuckets();
  if (buckets && buckets.length > 0) {
    const collectPaths = async (
      bucketName: string,
      prefix: string,
    ): Promise<string[]> => {
      const { data: entries } = await admin.storage
        .from(bucketName)
        .list(prefix, { limit: 1000 });
      if (!entries || entries.length === 0) return [];

      const paths: string[] = [];
      for (const entry of entries) {
        const fullPath = `${prefix}/${entry.name}`;
        // Supabase Storage represents folders as entries with null id
        if (entry.id === null) {
          paths.push(...(await collectPaths(bucketName, fullPath)));
        } else {
          paths.push(fullPath);
        }
      }
      return paths;
    };

    for (const bucket of buckets) {
      const paths = await collectPaths(bucket.name, user.id);
      if (paths.length > 0) {
        await admin.storage.from(bucket.name).remove(paths);
      }
    }
  }

  // Deleting the auth user cascades all rows referencing auth.users(id).
  const { error: deleteError } = await admin.auth.admin.deleteUser(user.id);
  if (deleteError) {
    return {
      ok: false,
      error:
        "Could not delete your account right now. Check SUPABASE_SERVICE_ROLE_KEY on the server and try again.",
    };
  }

  await supabase.auth.signOut();
  redirect("/login?deleted=1");
}
