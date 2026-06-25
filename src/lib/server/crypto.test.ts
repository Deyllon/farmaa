import { beforeEach, describe, expect, it } from "vitest";

import {
  blindIndex,
  blindIndexDocument,
  blindIndexPhone,
  decryptText,
  encryptText,
  normalizeDocument,
  normalizeEmail,
  normalizePhone
} from "./crypto";

const encryptionKey = "base64:AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA=";
const piiIndexKey = "base64:BBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBB=";

describe("server crypto", () => {
  beforeEach(() => {
    process.env.APP_ENCRYPTION_KEY = encryptionKey;
    process.env.PII_INDEX_KEY = piiIndexKey;
  });

  it("normalizes email, phone and documents", () => {
    expect(normalizeEmail("  Test@Example.com ")).toBe("test@example.com");
    expect(normalizePhone("(11) 9 9999-9999")).toBe("11999999999");
    expect(normalizeDocument("12.345.678/0001-90")).toBe("12345678000190");
  });

  it("encrypts and decrypts text", () => {
    const payload = encryptText("dados-sensiveis");
    expect(decryptText(payload)).toBe("dados-sensiveis");
  });

  it("creates stable blind indexes for normalized values", () => {
    expect(blindIndex("Test@Example.com")).toBe(blindIndex("test@example.com"));
    expect(blindIndexPhone("(11) 99999-9999")).toBe(blindIndexPhone("11999999999"));
    expect(blindIndexDocument("12.345.678/0001-90")).toBe(blindIndexDocument("12345678000190"));
  });
});
