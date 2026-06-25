import { describe, expect, it } from "vitest";

import { hashPassword, passwordPolicy, verifyPassword } from "./password";

describe("password hashing", () => {
  it("hashes and verifies passwords", () => {
    const hash = hashPassword("SenhaForte@123");

    expect(hash).toContain("scrypt$");
    expect(verifyPassword("SenhaForte@123", hash)).toBe(true);
    expect(verifyPassword("senhaerrada", hash)).toBe(false);
  });

  it("rejects oversized passwords", () => {
    expect(passwordPolicy("a".repeat(256))).toBe(true);
    expect(() => hashPassword("a".repeat(257))).toThrow(/256 bytes/);
  });
});
