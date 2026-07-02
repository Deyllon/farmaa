import { beforeEach, describe, expect, it, vi } from "vitest";

const { bootstrapAdminAccountMock } = vi.hoisted(() => ({
  bootstrapAdminAccountMock: vi.fn()
}));

vi.mock("@/lib/server/admin", () => ({
  bootstrapAdminAccount: bootstrapAdminAccountMock
}));

import { POST } from "./route";

describe("admin bootstrap route", () => {
  beforeEach(() => {
    process.env.ADMIN_BOOTSTRAP_TOKEN = "bootstrap-secret-token";
    process.env.NEXT_PUBLIC_APP_URL = "http://localhost:3000";
    process.env.APP_ENCRYPTION_KEY = "base64:AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA=";
    process.env.PII_INDEX_KEY = "base64:BBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBB=";
    process.env.JWT_SECRET = "x".repeat(32);
    bootstrapAdminAccountMock.mockReset();
  });

  it("rejects invalid bootstrap tokens", async () => {
    const response = await POST(
      new Request("http://localhost/api/admin/bootstrap", {
        method: "POST",
        headers: {
          "x-admin-bootstrap-token": "wrong-token",
          "content-type": "application/json"
        },
        body: JSON.stringify({ email: "admin@example.com" })
      }) as unknown as Parameters<typeof POST>[0]
    );

    expect(response.status).toBe(403);
  });

  it("bootstraps the admin account when the token is valid", async () => {
    bootstrapAdminAccountMock.mockResolvedValue({
      mode: "promoted",
      user: {
        id: "user-1",
        role: "ADMIN",
        createdAt: new Date("2026-01-01T00:00:00.000Z")
      }
    });

    const response = await POST(
      new Request("http://localhost/api/admin/bootstrap", {
        method: "POST",
        headers: {
          "x-admin-bootstrap-token": "bootstrap-secret-token",
          "content-type": "application/json"
        },
        body: JSON.stringify({ email: "admin@example.com" })
      }) as unknown as Parameters<typeof POST>[0]
    );

    expect(response.status).toBe(200);
    expect(bootstrapAdminAccountMock).toHaveBeenCalledWith(
      expect.objectContaining({
        email: "admin@example.com"
      })
    );
  });
});
