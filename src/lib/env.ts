export interface PublicSupabaseEnv {
  url: string;
  anonKey: string;
}

export function getPublicSupabaseEnv(): PublicSupabaseEnv | null {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim();

  if (!url || !anonKey) {
    return null;
  }

  try {
    const parsed = new URL(url);
    if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
      return null;
    }
  } catch {
    return null;
  }

  return { url, anonKey };
}

export function isSupabaseConfigured(): boolean {
  return getPublicSupabaseEnv() !== null;
}

export function getMissingSupabaseEnvNames(): string[] {
  const missing: string[] = [];
  if (!process.env.NEXT_PUBLIC_SUPABASE_URL?.trim()) {
    missing.push("NEXT_PUBLIC_SUPABASE_URL");
  }
  if (!process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim()) {
    missing.push("NEXT_PUBLIC_SUPABASE_ANON_KEY");
  }
  return missing;
}

export function getServiceRoleKey(): string | null {
  const value = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();
  return value ? value : null;
}

export function parseEncryptionKey(raw: string | undefined): Buffer | null {
  const trimmed = raw?.trim();
  if (!trimmed) {
    return null;
  }

  // Support 64-character hex string (32 bytes)
  if (/^[0-9a-fA-F]{64}$/.test(trimmed)) {
    return Buffer.from(trimmed, "hex");
  }

  // Support base64 string decoding to exactly 32 bytes
  const decoded = Buffer.from(trimmed, "base64");
  if (decoded.length === 32) {
    return decoded;
  }

  return null;
}

export function getEncryptionKeyBuffer(): Buffer | null {
  return parseEncryptionKey(process.env.ENCRYPTION_KEY);
}

export function getAppUrl(fallbackOrigin?: string): string {
  const configured = process.env.NEXT_PUBLIC_APP_URL?.trim();
  if (configured) {
    try {
      const parsed = new URL(configured);
      if (parsed.protocol === "https:" || parsed.protocol === "http:") {
        return parsed.origin;
      }
    } catch {
      // Ignore invalid URL and fall back below.
    }
  }

  if (fallbackOrigin) {
    try {
      const parsed = new URL(fallbackOrigin);
      if (parsed.protocol === "https:" || parsed.protocol === "http:") {
        return parsed.origin;
      }
    } catch {
      // Ignore invalid fallback.
    }
  }

  return "http://localhost:3000";
}

interface HeaderLike {
  get(name: string): string | null;
}

/**
 * Resolves the active request origin safely so Google OAuth always redirects
 * back to the domain the user actually visited (Render -> Render, localhost -> localhost),
 * even if NEXT_PUBLIC_APP_URL was accidentally left pointing at localhost.
 */
export function resolveRequestOrigin(
  headerStore: HeaderLike,
  fallbackUrl?: string,
): string {
  const originHeader = headerStore.get("origin")?.trim();
  if (originHeader) {
    try {
      const parsed = new URL(originHeader);
      if (parsed.protocol === "https:" || parsed.protocol === "http:") {
        return parsed.origin;
      }
    } catch {
      // Ignore malformed Origin header.
    }
  }

  const forwardedHost = headerStore
    .get("x-forwarded-host")
    ?.split(",")[0]
    ?.trim();
  const host = forwardedHost || headerStore.get("host")?.trim();

  if (host && /^[a-zA-Z0-9.-]+(:\d+)?$/.test(host)) {
    const isLocalHost =
      host.startsWith("localhost") ||
      host.startsWith("127.0.0.1") ||
      host.startsWith("[::1]");
    const forwardedProto = headerStore
      .get("x-forwarded-proto")
      ?.split(",")[0]
      ?.trim();
    const proto =
      forwardedProto === "http" || forwardedProto === "https"
        ? forwardedProto
        : isLocalHost
          ? "http"
          : "https";

    return `${proto}://${host}`;
  }

  return getAppUrl(fallbackUrl);
}
