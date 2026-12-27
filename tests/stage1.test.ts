import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { describe, it } from "node:test";
import {
  formatAlertTimestamp,
  getAlertBadgeVariant,
  getAlertKindLabel,
} from "../src/features/alerts/format.ts";
import {
  deleteAccountSchema,
  saveApiKeySchema,
  weatherSettingsSchema,
} from "../src/features/settings/schema.ts";
import { decryptSecret, encryptSecret, getLast4 } from "../src/lib/crypto.ts";
import {
  getAppUrl,
  getMissingSupabaseEnvNames,
  getPublicSupabaseEnv,
  parseEncryptionKey,
  resolveRequestOrigin,
} from "../src/lib/env.ts";
import {
  generateSyncToken,
  hashSyncToken,
  verifySyncTokenHash,
} from "../src/lib/tokens.ts";

describe("env helpers", () => {
  it("returns null and lists missing keys when env vars are empty", () => {
    const prevUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const prevKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

    delete process.env.NEXT_PUBLIC_SUPABASE_URL;
    delete process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

    try {
      assert.equal(getPublicSupabaseEnv(), null);
      assert.deepEqual(getMissingSupabaseEnvNames(), [
        "NEXT_PUBLIC_SUPABASE_URL",
        "NEXT_PUBLIC_SUPABASE_ANON_KEY",
      ]);
    } finally {
      if (prevUrl !== undefined) process.env.NEXT_PUBLIC_SUPABASE_URL = prevUrl;
      if (prevKey !== undefined) {
        process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = prevKey;
      }
    }
  });

  it("parses valid 32-byte base64 and hex encryption keys and rejects invalid ones", () => {
    const raw = randomBytes(32);
    assert.equal(parseEncryptionKey(raw.toString("base64"))?.length, 32);
    assert.equal(parseEncryptionKey(raw.toString("hex"))?.length, 32);
    assert.equal(parseEncryptionKey("too-short"), null);
    assert.equal(parseEncryptionKey(undefined), null);
  });

  it("returns normalized app origin with fallback", () => {
    const prev = process.env.NEXT_PUBLIC_APP_URL;
    delete process.env.NEXT_PUBLIC_APP_URL;
    try {
      assert.equal(
        getAppUrl("https://my-fork.example.org/login"),
        "https://my-fork.example.org",
      );
      assert.equal(getAppUrl(), "http://localhost:3000");
    } finally {
      if (prev !== undefined) process.env.NEXT_PUBLIC_APP_URL = prev;
    }
  });

  it("prefers actual request headers over a stale localhost app URL", () => {
    const prev = process.env.NEXT_PUBLIC_APP_URL;
    process.env.NEXT_PUBLIC_APP_URL = "http://localhost:3000";
    try {
      const renderHeaders = new Headers({
        "x-forwarded-host": "my-app.onrender.com",
        "x-forwarded-proto": "https",
      });
      assert.equal(
        resolveRequestOrigin(renderHeaders, "http://localhost:10000"),
        "https://my-app.onrender.com",
      );

      const localHeaders = new Headers({
        origin: "http://localhost:3000",
      });
      assert.equal(
        resolveRequestOrigin(localHeaders),
        "http://localhost:3000",
      );
    } finally {
      if (prev !== undefined) {
        process.env.NEXT_PUBLIC_APP_URL = prev;
      } else {
        delete process.env.NEXT_PUBLIC_APP_URL;
      }
    }
  });
});

describe("API key encryption (AES-256-GCM)", () => {
  it("encrypts and decrypts back to the exact secret with unique IVs", () => {
    const key = randomBytes(32);
    const sample = "demo_key_value_for_unit_test_1234";

    const first = encryptSecret(sample, key);
    const second = encryptSecret(sample, key);

    assert.notEqual(first.iv, second.iv);
    assert.notEqual(first.ciphertext, sample);
    assert.equal(first.last4, "1234");
    assert.equal(getLast4(sample), "1234");
    assert.equal(decryptSecret(first, key), sample);
    assert.equal(decryptSecret(second, key), sample);
  });

  it("fails decryption with wrong key or tampered auth tag", () => {
    const key = randomBytes(32);
    const wrongKey = randomBytes(32);
    const encrypted = encryptSecret("sample_secret_value_5678", key);

    assert.throws(() => decryptSecret(encrypted, wrongKey));
    assert.throws(() =>
      decryptSecret(
        {
          ...encrypted,
          ciphertext: Buffer.from("tampered-data").toString("base64"),
        },
        key,
      ),
    );
  });
});

describe("sync token hashing", () => {
  it("generates unique tokens and verifies matching SHA-256 hashes", () => {
    const tokenA = generateSyncToken();
    const tokenB = generateSyncToken();

    assert.notEqual(tokenA.rawToken, tokenB.rawToken);
    assert.equal(tokenA.tokenHash.length, 64);
    assert.equal(tokenA.tokenHash, hashSyncToken(tokenA.rawToken));
    assert.equal(tokenA.last4, tokenA.rawToken.slice(-4));
    assert.equal(verifySyncTokenHash(tokenA.rawToken, tokenA.tokenHash), true);
    assert.equal(verifySyncTokenHash(tokenB.rawToken, tokenA.tokenHash), false);
  });
});

describe("settings validation", () => {
  it("validates API key provider and length", () => {
    assert.equal(
      saveApiKeySchema.safeParse({
        provider: "gemini",
        apiKey: "placeholder_value_9999",
      }).success,
      true,
    );
    assert.equal(
      saveApiKeySchema.safeParse({
        provider: "unknown",
        apiKey: "placeholder_value_9999",
      }).success,
      false,
    );
    assert.equal(
      saveApiKeySchema.safeParse({ provider: "groq", apiKey: "short" }).success,
      false,
    );
  });

  it("validates weather coordinates as a matching pair or both blank", () => {
    assert.equal(
      weatherSettingsSchema.safeParse({
        label: "Campus",
        latitude: "28.6139",
        longitude: "77.209",
        timezone: "Asia/Kolkata",
      }).success,
      true,
    );
    assert.equal(
      weatherSettingsSchema.safeParse({
        label: "Campus",
        latitude: "28.6139",
        longitude: "77.209",
        timezone: "Not/A_Timezone",
      }).success,
      false,
    );
    assert.equal(
      weatherSettingsSchema.safeParse({
        label: "",
        latitude: "",
        longitude: "",
      }).success,
      true,
    );
    assert.equal(
      weatherSettingsSchema.safeParse({
        label: "Campus",
        latitude: "28.6",
        longitude: "",
      }).success,
      false,
    );
    assert.equal(
      weatherSettingsSchema.safeParse({
        label: "Campus",
        latitude: "120",
        longitude: "77.2",
      }).success,
      false,
    );
  });

  it("requires exact DELETE confirmation", () => {
    assert.equal(deleteAccountSchema.safeParse({ confirmation: "DELETE" }).success, true);
    assert.equal(deleteAccountSchema.safeParse({ confirmation: "delete" }).success, false);
    assert.equal(deleteAccountSchema.safeParse({ confirmation: "" }).success, false);
  });
});

describe("alert formatting", () => {
  it("maps known alert kinds including missing_api_key", () => {
    assert.equal(getAlertKindLabel("ai_limit"), "AI limit reached");
    assert.equal(getAlertKindLabel("missing_api_key"), "API key missing");
    assert.equal(getAlertKindLabel("github_token_expired"), "GitHub token expired");
    assert.equal(getAlertBadgeVariant("error"), "danger");
    assert.equal(getAlertBadgeVariant("warning"), "warning");
    assert.equal(getAlertBadgeVariant("info"), "accent");
  });

  it("handles invalid timestamps safely", () => {
    assert.equal(formatAlertTimestamp("not-a-date"), "Unknown time");
    assert.notEqual(
      formatAlertTimestamp("2026-12-26T10:30:00.000Z"),
      "Unknown time",
    );
  });
});
