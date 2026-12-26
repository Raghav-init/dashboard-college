import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";
import { getEncryptionKeyBuffer } from "./env.ts";

const ALGORITHM = "aes-256-gcm";
const IV_LENGTH_BYTES = 12;
const KEY_VERSION = 1;

export interface EncryptedSecret {
  ciphertext: string;
  iv: string;
  authTag: string;
  keyVersion: number;
  last4: string;
}

export function getLast4(secret: string): string {
  const trimmed = secret.trim();
  return trimmed.slice(-4);
}

function resolveKey(overrideKey?: Buffer): Buffer {
  const key = overrideKey ?? getEncryptionKeyBuffer();
  if (!key || key.length !== 32) {
    throw new Error(
      "ENCRYPTION_KEY is missing or invalid. Provide a 32-byte base64 or 64-char hex secret on the server.",
    );
  }
  return key;
}

export function encryptSecret(
  plaintext: string,
  overrideKey?: Buffer,
): EncryptedSecret {
  const trimmed = plaintext.trim();
  if (!trimmed) {
    throw new Error("Cannot encrypt an empty value.");
  }

  const key = resolveKey(overrideKey);
  const iv = randomBytes(IV_LENGTH_BYTES);
  const cipher = createCipheriv(ALGORITHM, key, iv);

  const encrypted = Buffer.concat([
    cipher.update(trimmed, "utf8"),
    cipher.final(),
  ]);
  const authTag = cipher.getAuthTag();

  return {
    ciphertext: encrypted.toString("base64"),
    iv: iv.toString("base64"),
    authTag: authTag.toString("base64"),
    keyVersion: KEY_VERSION,
    last4: getLast4(trimmed),
  };
}

export function decryptSecret(
  payload: Pick<EncryptedSecret, "ciphertext" | "iv" | "authTag">,
  overrideKey?: Buffer,
): string {
  const key = resolveKey(overrideKey);
  const iv = Buffer.from(payload.iv, "base64");
  const authTag = Buffer.from(payload.authTag, "base64");
  const ciphertext = Buffer.from(payload.ciphertext, "base64");

  const decipher = createDecipheriv(ALGORITHM, key, iv);
  decipher.setAuthTag(authTag);

  const decrypted = Buffer.concat([
    decipher.update(ciphertext),
    decipher.final(),
  ]);

  return decrypted.toString("utf8");
}
