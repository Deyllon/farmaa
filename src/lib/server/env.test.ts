import { describe, expect, it } from "vitest";

import { readServerEnv } from "./env";

describe("server env", () => {
  it("rejects missing encryption keys", () => {
    const previousEncryption = process.env.APP_ENCRYPTION_KEY;
    const previousIndex = process.env.PII_INDEX_KEY;
    const previousJwt = process.env.JWT_SECRET;

    delete process.env.APP_ENCRYPTION_KEY;
    delete process.env.PII_INDEX_KEY;
    delete process.env.JWT_SECRET;

    expect(() => readServerEnv()).toThrow();

    if (previousEncryption === undefined) {
      delete process.env.APP_ENCRYPTION_KEY;
    } else {
      process.env.APP_ENCRYPTION_KEY = previousEncryption;
    }

    if (previousIndex === undefined) {
      delete process.env.PII_INDEX_KEY;
    } else {
      process.env.PII_INDEX_KEY = previousIndex;
    }

    if (previousJwt === undefined) {
      delete process.env.JWT_SECRET;
    } else {
      process.env.JWT_SECRET = previousJwt;
    }
  });
});
