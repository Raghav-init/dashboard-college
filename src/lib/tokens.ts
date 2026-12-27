import { createHash, randomBytes, timingSafeEqual } from "node:crypto";

const TOKEN_PREFIX = "cd_";
const PROJECT_API_KEY_PREFIX = "cdk_";
const TOKEN_BYTES = 32;

export interface GeneratedSyncToken {
  rawToken: string;
  tokenHash: string;
  last4: string;
}

export function hashSyncToken(rawToken: string): string {
  return createHash("sha256").update(rawToken.trim(), "utf8").digest("hex");
}

export function generateSyncToken(): GeneratedSyncToken {
  const rawToken = `${TOKEN_PREFIX}${randomBytes(TOKEN_BYTES).toString("base64url")}`;
  return {
    rawToken,
    tokenHash: hashSyncToken(rawToken),
    last4: rawToken.slice(-4),
  };
}

export function generateProjectApiKey(): GeneratedSyncToken {
  const rawToken = `${PROJECT_API_KEY_PREFIX}${randomBytes(TOKEN_BYTES).toString("base64url")}`;
  return {
    rawToken,
    tokenHash: hashSyncToken(rawToken),
    last4: rawToken.slice(-4),
  };
}

export function verifySyncTokenHash(
  rawToken: string,
  expectedHashHex: string,
): boolean {
  const actualHex = hashSyncToken(rawToken);
  if (actualHex.length !== expectedHashHex.length) {
    return false;
  }

  return timingSafeEqual(
    Buffer.from(actualHex, "hex"),
    Buffer.from(expectedHashHex, "hex"),
  );
}
