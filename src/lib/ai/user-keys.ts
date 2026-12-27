import type { SupabaseClient } from "@supabase/supabase-js";
import { decryptSecret } from "@/lib/crypto";
import { getEncryptionKeyBuffer } from "@/lib/env";
import { createServerSupabaseClient } from "@/lib/supabase/server";

export type AiProvider = "gemini" | "groq";

export interface UserAiKeys {
  gemini: string | null;
  groq: string | null;
}

/**
 * Loads and decrypts ONLY the specified user's own AI keys.
 * Never falls back to any site owner / environment API key.
 * Never logs or returns keys to the browser.
 */
export async function getUserDecryptedAiKeys(
  userId: string,
  supabaseOverride?: SupabaseClient,
): Promise<{ ok: true; keys: UserAiKeys } | { ok: false; error: string }> {
  const encryptionKey = getEncryptionKeyBuffer();
  if (!encryptionKey) {
    return {
      ok: false,
      error:
        "Server ENCRYPTION_KEY is missing or invalid. Configure it before using AI extraction.",
    };
  }

  const supabase = supabaseOverride ?? (await createServerSupabaseClient());
  if (!supabase) {
    return { ok: false, error: "Supabase is not configured." };
  }

  const { data, error } = await supabase
    .from("user_api_keys")
    .select("provider, ciphertext, iv, auth_tag")
    .eq("user_id", userId)
    .in("provider", ["gemini", "groq"]);

  if (error) {
    return {
      ok: false,
      error: "Could not read your saved API keys. Check database migrations.",
    };
  }

  const keys: UserAiKeys = { gemini: null, groq: null };
  for (const row of data ?? []) {
    try {
      const decrypted = decryptSecret(
        {
          ciphertext: row.ciphertext,
          iv: row.iv,
          authTag: row.auth_tag,
        },
        encryptionKey,
      );
      if (row.provider === "gemini") keys.gemini = decrypted;
      if (row.provider === "groq") keys.groq = decrypted;
    } catch {
      return {
        ok: false,
        error:
          "Could not decrypt your saved API key. Re-save it in Settings (the server ENCRYPTION_KEY may have changed).",
      };
    }
  }

  return { ok: true, keys };
}
