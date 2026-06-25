import "server-only";

import {
  blindIndexValue,
  decryptText,
  encryptText,
  normalizeDocument,
  normalizeEmail,
  normalizeBrazilianPhone
} from "./crypto";

type PiiEncryptResult = { ciphertext: Buffer; blindIndex: string; normalized: string };

export function encryptPiiValue(
  value: string,
  normalize: (input: string) => string = normalizeEmail
): PiiEncryptResult {
  const normalized = normalize(value);
  return {
    ciphertext: encryptText(normalized),
    blindIndex: blindIndexValue(normalized, (input) => input),
    normalized
  };
}

export function encryptEmail(value: string): PiiEncryptResult {
  return encryptPiiValue(value, normalizeEmail);
}

export function encryptPhone(value: string): PiiEncryptResult {
  return encryptPiiValue(value, normalizeBrazilianPhone);
}

export function encryptDocument(value: string): PiiEncryptResult {
  return encryptPiiValue(value, normalizeDocument);
}

export function decryptPiiField(value: Buffer): string {
  return decryptText(value);
}
