import { beforeEach, describe, expect, it, vi } from "vitest";

const { prismaMock, encryptEmailMock, encryptPhoneMock, hashPasswordMock } = vi.hoisted(() => ({
  prismaMock: {
    user: {
      findUnique: vi.fn(),
      create: vi.fn(),
      update: vi.fn()
    },
    refreshToken: {
      updateMany: vi.fn()
    }
  },
  encryptEmailMock: vi.fn(),
  encryptPhoneMock: vi.fn(),
  hashPasswordMock: vi.fn()
}));

vi.mock("@/lib/prisma", () => ({
  prisma: prismaMock
}));

vi.mock("@/lib/server/pii", () => ({
  encryptEmail: encryptEmailMock,
  encryptPhone: encryptPhoneMock
}));

vi.mock("@/lib/server/password", () => ({
  hashPassword: hashPasswordMock,
  passwordPolicy: () => true
}));

import { bootstrapAdminAccount } from "./admin";

describe("admin bootstrap helper", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    process.env.APP_ENCRYPTION_KEY = "base64:AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA=";
    process.env.PII_INDEX_KEY = "base64:BBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBB=";

    encryptEmailMock.mockReturnValue({
      ciphertext: Buffer.from("email"),
      blindIndex: "email-index",
      normalized: "admin@example.com"
    });
    encryptPhoneMock.mockReturnValue({
      ciphertext: Buffer.from("phone"),
      blindIndex: "phone-index",
      normalized: "5511999999999"
    });
    hashPasswordMock.mockReturnValue("hashed-password");
  });

  it("creates a new admin when the email does not exist", async () => {
    prismaMock.user.findUnique.mockResolvedValue(null);
    prismaMock.user.create.mockResolvedValue({
      id: "user-1",
      role: "ADMIN",
      createdAt: new Date("2026-01-01T00:00:00.000Z")
    });

    const result = await bootstrapAdminAccount({
      email: "admin@example.com",
      name: "Admin Farma",
      phone: "11999999999",
      password: "SenhaForte@123"
    });

    expect(result.mode).toBe("created");
    expect(prismaMock.user.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          role: "ADMIN",
          emailBlindIndex: "email-index",
          phoneBlindIndex: "phone-index",
          passwordHash: "hashed-password"
        })
      })
    );
  });

  it("promotes an existing user and revokes active refresh tokens", async () => {
    prismaMock.user.findUnique.mockResolvedValue({
      id: "user-2",
      role: "CUSTOMER",
      createdAt: new Date("2026-01-01T00:00:00.000Z")
    });
    prismaMock.user.update.mockResolvedValue({
      id: "user-2",
      role: "ADMIN",
      createdAt: new Date("2026-01-01T00:00:00.000Z")
    });

    const result = await bootstrapAdminAccount({
      email: "admin@example.com"
    });

    expect(result.mode).toBe("promoted");
    expect(prismaMock.user.update).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          role: "ADMIN"
        })
      })
    );
    expect(prismaMock.refreshToken.updateMany).toHaveBeenCalled();
  });
});
