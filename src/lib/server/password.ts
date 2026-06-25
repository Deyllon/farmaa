import "server-only";

import { randomBytes, scryptSync, timingSafeEqual } from "node:crypto";

const PASSWORD_PREFIX = "scrypt";
const SALT_BYTES = 16;
const KEY_LENGTH = 64;

type ScryptParams = {
  N: number;
  r: number;
  p: number;
};

const DEFAULT_PARAMS: ScryptParams = {
  N: 16384,
  r: 8,
  p: 1
};

function encodePasswordHash(salt: Buffer, hash: Buffer, params: ScryptParams): string {
  return [
    PASSWORD_PREFIX,
    params.N,
    params.r,
    params.p,
    salt.toString("base64"),
    hash.toString("base64")
  ].join("$");
}

function parsePasswordHash(encoded: string) {
  const [prefix, n, r, p, saltB64, hashB64] = encoded.split("$");
  if (prefix !== PASSWORD_PREFIX || !n || !r || !p || !saltB64 || !hashB64) {
    throw new Error("Invalid password hash format");
  }

  return {
    params: {
      N: Number(n),
      r: Number(r),
      p: Number(p)
    },
    salt: Buffer.from(saltB64, "base64"),
    hash: Buffer.from(hashB64, "base64")
  };
}

export function hashPassword(password: string): string {
  if (Buffer.byteLength(password, "utf8") > 256) {
    throw new Error("Password exceeds 256 bytes");
  }

  const salt = randomBytes(SALT_BYTES);
  const hash = scryptSync(password, salt, KEY_LENGTH, DEFAULT_PARAMS);
  return encodePasswordHash(salt, hash, DEFAULT_PARAMS);
}

export function verifyPassword(password: string, encoded: string): boolean {
  const parsed = parsePasswordHash(encoded);
  const hash = scryptSync(password, parsed.salt, parsed.hash.length, parsed.params);

  if (hash.length !== parsed.hash.length) {
    return false;
  }

  return timingSafeEqual(hash, parsed.hash);
}

export function passwordPolicy(value: string): boolean {
  return Buffer.byteLength(value, "utf8") <= 256;
}
