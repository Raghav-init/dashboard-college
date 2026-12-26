import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  formatAlertTimestamp,
  getAlertBadgeVariant,
  getAlertKindLabel,
} from "../src/features/alerts/format.ts";
import { loginSchema } from "../src/features/auth/schema.ts";
import {
  getMissingSupabaseEnvNames,
  getPublicSupabaseEnv,
} from "../src/lib/env.ts";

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

  it("rejects invalid Supabase URLs", () => {
    const prevUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const prevKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

    process.env.NEXT_PUBLIC_SUPABASE_URL = "not-a-url";
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = "example-key";

    try {
      assert.equal(getPublicSupabaseEnv(), null);
    } finally {
      if (prevUrl !== undefined) {
        process.env.NEXT_PUBLIC_SUPABASE_URL = prevUrl;
      } else {
        delete process.env.NEXT_PUBLIC_SUPABASE_URL;
      }
      if (prevKey !== undefined) {
        process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = prevKey;
      } else {
        delete process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
      }
    }
  });
});

describe("loginSchema", () => {
  it("accepts a trimmed email and non-empty password", () => {
    const result = loginSchema.safeParse({
      email: "  student@example.edu  ",
      password: "strong-password",
    });

    assert.equal(result.success, true);
    if (result.success) {
      assert.equal(result.data.email, "student@example.edu");
    }
  });

  it("rejects invalid email and blank password", () => {
    assert.equal(
      loginSchema.safeParse({ email: "bad-email", password: "secret" }).success,
      false,
    );
    assert.equal(
      loginSchema.safeParse({ email: "student@example.edu", password: "" })
        .success,
      false,
    );
  });
});

describe("alert formatting", () => {
  it("maps known alert kinds and severities", () => {
    assert.equal(getAlertKindLabel("ai_limit"), "AI limit reached");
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
