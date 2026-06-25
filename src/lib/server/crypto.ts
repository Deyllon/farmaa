import "server-only";

import { createCipheriv, createDecipheriv, createHmac, randomBytes, timingSafeEqual } from "node:crypto";

const KEY_PREFIX = "base64:";
const AES_KEY_BYTES = 32;
const IV_BYTES = 12;
const HMAC_BYTES = 32;

function decodeBase64Key(value: string, name: string): Buffer {
  if (!value.startsWith(KEY_PREFIX)) {
    throw new Error(`${name} must start with "${KEY_PREFIX}"`);
  }

  const raw = Buffer.from(value.slice(KEY_PREFIX.length), "base64");
  if (raw.length !== AES_KEY_BYTES) {
    throw new Error(`${name} must decode to exactly ${AES_KEY_BYTES} bytes`);
  }

  return raw;
}

export function readKey(envName: string): Buffer {
  const value = process.env[envName];
  if (!value) {
    throw new Error(`${envName} is required`);
  }

  return decodeBase64Key(value, envName);
}

export function readEncryptionKey(): Buffer {
  return readKey("APP_ENCRYPTION_KEY");
}

export function readIndexKey(): Buffer {
  return readKey("PII_INDEX_KEY");
}

export function encryptText(plainText: string): Buffer {
  const iv = randomBytes(IV_BYTES);
  const key = readEncryptionKey();
  const cipher = createCipheriv("aes-256-gcm", key, iv);
  const encrypted = Buffer.concat([cipher.update(plainText, "utf8"), cipher.final()]);
  const tag = cipher.getAuthTag();

  return Buffer.concat([iv, tag, encrypted]);
}

export function decryptText(payload: Buffer): string {
  if (payload.length < IV_BYTES + 16 + 1) {
    throw new Error("Encrypted payload is too short");
  }

  const key = readEncryptionKey();
  const iv = payload.subarray(0, IV_BYTES);
  const tag = payload.subarray(IV_BYTES, IV_BYTES + 16);
  const ciphertext = payload.subarray(IV_BYTES + 16);
  const decipher = createDecipheriv("aes-256-gcm", key, iv);
  decipher.setAuthTag(tag);

  return Buffer.concat([decipher.update(ciphertext), decipher.final()]).toString("utf8");
}

export type NormalizeOptions = {
  trim?: boolean;
  lowerCase?: boolean;
  digitsOnly?: boolean;
};

export function normalizeValue(value: string, options: NormalizeOptions = {}): string {
  const { trim = true, lowerCase = false, digitsOnly = false } = options;

  let normalized = value;
  if (digitsOnly) {
    normalized = normalized.replace(/\D+/g, "");
  }

  if (trim) {
    normalized = normalized.trim();
  }

  if (lowerCase) {
    normalized = normalized.toLowerCase();
  }

  return normalized;
}

export function normalizeEmail(value: string): string {
  return normalizeValue(value, { trim: true, lowerCase: true });
}

export function normalizePhone(value: string): string {
  return normalizeValue(value, { digitsOnly: true });
}

export function normalizeBrazilianPhone(value: string): string {
  const digits = normalizePhone(value);
  if (!digits) {
    return digits;
  }

  return digits.startsWith("55") ? digits : `55${digits}`;
}

export function normalizeDocument(value: string): string {
  return normalizeValue(value, { digitsOnly: true });
}

export function blindIndexValue(value: string, normalize: (input: string) => string = (input) =>
  normalizeValue(input, { trim: true, lowerCase: true })): string {
  const normalized = normalize(value);
  const hmac = createHmac("sha256", readIndexKey()).update(normalized).digest();
  return hmac.toString("hex");
}

export function blindIndex(value: string): string {
  return blindIndexValue(value);
}

export function blindIndexPhone(value: string): string {
  return blindIndexValue(value, normalizeBrazilianPhone);
}

export function blindIndexDocument(value: string): string {
  return blindIndexValue(value, normalizeDocument);
}

export function safeEqualHex(a: string, b: string): boolean {
  const left = Buffer.from(a, "hex");
  const right = Buffer.from(b, "hex");

  if (left.length !== right.length) {
    return false;
  }

  return timingSafeEqual(left, right);
}

export function keyVersionFromEnv(): number {
  return 1;
}

export function blobPrefix(): string {
  return KEY_PREFIX;
}

export function hmacSizeBytes(): number {
  return HMAC_BYTES;
}
