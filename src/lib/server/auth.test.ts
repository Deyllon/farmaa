import { beforeEach, describe, expect, it } from "vitest";

import {
  accessCookieName,
  buildAccessCookie,
  buildRefreshCookie,
  createAccessExpiry,
  createRefreshExpiry,
  createRefreshToken,
  hashRefreshToken,
  refreshCookieName
} from "./auth";

describe("auth helpers", () => {
  beforeEach(() => {
    process.env.JWT_SECRET = "x".repeat(32);
  });

  it("creates access and refresh cookie metadata", () => {
    const accessExpiry = createAccessExpiry(new Date("2026-01-01T00:00:00.000Z"));
    const refreshExpiry = createRefreshExpiry(new Date("2026-01-01T00:00:00.000Z"));
    const accessCookie = buildAccessCookie("access-token", accessExpiry);
    const refreshCookie = buildRefreshCookie("refresh-token", refreshExpiry);

    expect(accessCookie.name).toBe(accessCookieName());
    expect(accessCookie.options.httpOnly).toBe(true);
    expect(accessCookie.options.path).toBe("/");
    expect(accessExpiry.getTime() - new Date("2026-01-01T00:00:00.000Z").getTime()).toBe(30 * 60 * 1000);

    expect(refreshCookie.name).toBe(refreshCookieName());
    expect(refreshCookie.options.httpOnly).toBe(true);
    expect(refreshCookie.options.path).toBe("/api/auth");
    expect(refreshExpiry.getTime() - new Date("2026-01-01T00:00:00.000Z").getTime()).toBe(30 * 24 * 60 * 60 * 1000);
  });

  it("creates and hashes refresh tokens", () => {
    const token = createRefreshToken();

    expect(token).toHaveLength(64);
    expect(hashRefreshToken(token)).toHaveLength(64);
  });
});
