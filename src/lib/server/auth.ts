import "server-only";

import { createHash, randomBytes } from "node:crypto";

import { UserRole, type User } from "@prisma/client";
import { type NextRequest, NextResponse } from "next/server";
import { SignJWT, jwtVerify } from "jose";

import { prisma } from "@/lib/prisma";
import { readServerEnv } from "@/lib/server/env";
import { encryptEmail, encryptPhone } from "@/lib/server/pii";
import { hashPassword, verifyPassword } from "@/lib/server/password";

import { encryptText, normalizeEmail, normalizePhone } from "./crypto";

const ACCESS_TOKEN_KIND = "access";
const ACCESS_TOKEN_MINUTES = 30;
const REFRESH_TOKEN_DAYS = 30;
const ACCESS_COOKIE_NAME = "farmaa_access";
const REFRESH_COOKIE_NAME = "farmaa_refresh";
const REFRESH_TOKEN_BYTES = 48;

export type AuthAccountType = "customer" | "pharmacy";

export type RegisterInput = {
  name?: string;
  email: string;
  phone: string;
  password: string;
  accountType: AuthAccountType;
  pharmacyName?: string;
};

export type LoginInput = {
  identifier: string;
  password: string;
};

export type AuthIdentity = Pick<User, "id" | "role">;
export type AuthUser = Pick<User, "id" | "role" | "createdAt">;

export type TokenPair = {
  accessToken: string;
  accessExpiresAt: Date;
  refreshToken: string;
  refreshExpiresAt: Date;
};

function authSecret(): Uint8Array {
  return new TextEncoder().encode(readServerEnv().JWT_SECRET);
}

function toDbBytes(value: Buffer): Uint8Array<ArrayBuffer> {
  const bytes = new Uint8Array(value.byteLength);
  bytes.set(value);
  return bytes as Uint8Array<ArrayBuffer>;
}

function cookiePathForRefresh() {
  return "/api/auth";
}

export function accessCookieName() {
  return ACCESS_COOKIE_NAME;
}

export function refreshCookieName() {
  return REFRESH_COOKIE_NAME;
}

export function hashRefreshToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

export function createAccessExpiry(now = new Date()): Date {
  return new Date(now.getTime() + ACCESS_TOKEN_MINUTES * 60 * 1000);
}

export function createRefreshExpiry(now = new Date()): Date {
  return new Date(now.getTime() + REFRESH_TOKEN_DAYS * 24 * 60 * 60 * 1000);
}

export function createRefreshToken(): string {
  return randomBytes(REFRESH_TOKEN_BYTES).toString("base64url");
}

export function buildAccessCookie(token: string, expiresAt: Date) {
  return {
    name: ACCESS_COOKIE_NAME,
    value: token,
    options: {
      httpOnly: true,
      sameSite: "lax" as const,
      secure: process.env.NODE_ENV === "production",
      path: "/",
      expires: expiresAt
    }
  };
}

export function buildRefreshCookie(token: string, expiresAt: Date) {
  return {
    name: REFRESH_COOKIE_NAME,
    value: token,
    options: {
      httpOnly: true,
      sameSite: "lax" as const,
      secure: process.env.NODE_ENV === "production",
      path: cookiePathForRefresh(),
      expires: expiresAt
    }
  };
}

export function clearAccessCookie() {
  return {
    name: ACCESS_COOKIE_NAME,
    value: "",
    options: {
      httpOnly: true,
      sameSite: "lax" as const,
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: 0
    }
  };
}

export function clearRefreshCookie() {
  return {
    name: REFRESH_COOKIE_NAME,
    value: "",
    options: {
      httpOnly: true,
      sameSite: "lax" as const,
      secure: process.env.NODE_ENV === "production",
      path: cookiePathForRefresh(),
      maxAge: 0
    }
  };
}

export function getAccessTokenFromRequest(request: NextRequest): string | null {
  return request.cookies.get(ACCESS_COOKIE_NAME)?.value ?? null;
}

export function getRefreshTokenFromRequest(request: NextRequest): string | null {
  return request.cookies.get(REFRESH_COOKIE_NAME)?.value ?? null;
}

export function assertSameOrigin(request: NextRequest): void {
  const origin = request.headers.get("origin");
  if (!origin) {
    return;
  }

  const allowedOrigin = new URL(readServerEnv().NEXT_PUBLIC_APP_URL).origin;
  if (origin !== allowedOrigin) {
    throw new Error("Cross-origin request rejected");
  }
}

async function signAccessToken(user: AuthIdentity): Promise<string> {
  return new SignJWT({ role: user.role, kind: ACCESS_TOKEN_KIND })
    .setProtectedHeader({ alg: "HS256", typ: "JWT" })
    .setSubject(user.id)
    .setIssuedAt()
    .setExpirationTime("30m")
    .sign(authSecret());
}

async function verifyAccessToken(token: string): Promise<AuthIdentity | null> {
  try {
    const { payload } = await jwtVerify(token, authSecret(), {
      algorithms: ["HS256"]
    });

    if (payload.kind !== ACCESS_TOKEN_KIND || typeof payload.sub !== "string") {
      return null;
    }

    const role = payload.role;
    if (role !== UserRole.CUSTOMER && role !== UserRole.PHARMACY && role !== UserRole.ADMIN) {
      return null;
    }

    return {
      id: payload.sub,
      role
    };
  } catch {
    return null;
  }
}

async function createRefreshRecord(userId: string, request?: NextRequest) {
  const refreshToken = createRefreshToken();
  const refreshExpiresAt = createRefreshExpiry();

  await prisma.refreshToken.create({
    data: {
      userId,
      tokenHash: hashRefreshToken(refreshToken),
      userAgent: request?.headers.get("user-agent") ?? null,
      ipAddress: request?.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? null,
      expiresAt: refreshExpiresAt
    }
  });

  return { refreshToken, refreshExpiresAt };
}

export async function issueAuthTokens(user: AuthIdentity, request?: NextRequest): Promise<TokenPair> {
  const [accessToken, refreshRecord] = await Promise.all([
    signAccessToken(user),
    createRefreshRecord(user.id, request)
  ]);

  return {
    accessToken,
    accessExpiresAt: createAccessExpiry(),
    refreshToken: refreshRecord.refreshToken,
    refreshExpiresAt: refreshRecord.refreshExpiresAt
  };
}

export function buildAuthResponse<T>(payload: T, tokens?: TokenPair) {
  const response = NextResponse.json(payload);
  if (tokens) {
    response.cookies.set(buildAccessCookie(tokens.accessToken, tokens.accessExpiresAt));
    response.cookies.set(buildRefreshCookie(tokens.refreshToken, tokens.refreshExpiresAt));
  }

  return response;
}

export function buildLogoutResponse<T>(payload: T) {
  const response = NextResponse.json(payload);
  response.cookies.set(clearAccessCookie());
  response.cookies.set(clearRefreshCookie());
  return response;
}

async function refreshFromToken(request: NextRequest): Promise<{ user: AuthUser; tokens: TokenPair } | null> {
  const refreshToken = getRefreshTokenFromRequest(request);
  if (!refreshToken) {
    return null;
  }

  const tokenHash = hashRefreshToken(refreshToken);
  const record = await prisma.refreshToken.findUnique({
    where: { tokenHash },
    include: { user: true }
  });

  if (!record || record.revokedAt || record.expiresAt <= new Date()) {
    return null;
  }

  const nextTokens = await issueAuthTokens(
    {
      id: record.user.id,
      role: record.user.role
    },
    request
  );

  await prisma.refreshToken.update({
    where: { id: record.id },
    data: {
      revokedAt: new Date(),
      lastUsedAt: new Date()
    }
  });

  return {
    user: {
      id: record.user.id,
      role: record.user.role,
      createdAt: record.user.createdAt
    },
    tokens: nextTokens
  };
}

export async function resolveAuthUser(request: NextRequest): Promise<AuthUser | null> {
  const accessToken = getAccessTokenFromRequest(request);
  if (!accessToken) {
    return null;
  }

  const principal = await verifyAccessToken(accessToken);
  if (!principal) {
    return null;
  }

  return prisma.user.findUnique({
    where: { id: principal.id },
    select: { id: true, role: true, createdAt: true }
  });
}

export async function resolveAuthUserWithRefresh(
  request: NextRequest
): Promise<{ user: AuthUser; tokens?: TokenPair } | null> {
  const accessToken = getAccessTokenFromRequest(request);
  if (accessToken) {
    const principal = await verifyAccessToken(accessToken);
    if (principal) {
      const user = await prisma.user.findUnique({
        where: { id: principal.id },
        select: { id: true, role: true, createdAt: true }
      });

      if (user) {
        return { user };
      }
    }
  }

  return refreshFromToken(request);
}

export async function revokeCurrentRefreshToken(request: NextRequest): Promise<void> {
  const refreshToken = getRefreshTokenFromRequest(request);
  if (!refreshToken) {
    return;
  }

  await prisma.refreshToken.updateMany({
    where: { tokenHash: hashRefreshToken(refreshToken), revokedAt: null },
    data: { revokedAt: new Date() }
  });
}

function toUniqueSlug(input: string): string {
  const base = input
    .normalize("NFKD")
    .replace(/[^\w\s-]/g, "")
    .trim()
    .toLowerCase()
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-");

  return base || "farmacia";
}

async function createUniquePharmacySlug(publicName: string): Promise<string> {
  const base = toUniqueSlug(publicName);
  let candidate = base;
  let suffix = 2;

  while (await prisma.pharmacy.findUnique({ where: { slug: candidate } })) {
    candidate = `${base}-${suffix}`;
    suffix += 1;
  }

  return candidate;
}

export async function registerAccount(input: RegisterInput, request?: NextRequest) {
  const email = normalizeEmail(input.email);
  const phone = normalizePhone(input.phone);
  const role = input.accountType === "pharmacy" ? UserRole.PHARMACY : UserRole.CUSTOMER;
  const passwordHash = hashPassword(input.password);
  const emailData = encryptEmail(email);
  const phoneData = encryptPhone(phone);

  const user = await prisma.user.create({
    data: {
      role,
      emailCiphertext: toDbBytes(emailData.ciphertext),
      emailBlindIndex: emailData.blindIndex,
      phoneCiphertext: toDbBytes(phoneData.ciphertext),
      phoneBlindIndex: phoneData.blindIndex,
      nameCiphertext: input.name ? toDbBytes(encryptText(input.name.trim())) : null,
      passwordHash
    }
  });

  if (input.accountType === "pharmacy") {
    const publicName = input.pharmacyName?.trim() || input.name?.trim() || "Farmacia";
    await prisma.pharmacy.create({
      data: {
        ownerId: user.id,
        publicName,
        slug: await createUniquePharmacySlug(publicName),
        phoneCiphertext: toDbBytes(phoneData.ciphertext),
        phoneBlindIndex: phoneData.blindIndex
      }
    });
  }

  const tokens = await issueAuthTokens(
    {
      id: user.id,
      role: user.role
    },
    request
  );

  return { user, tokens };
}

export async function loginAccount(input: LoginInput, request?: NextRequest) {
  const identifier = input.identifier.trim();
  const emailData = identifier.includes("@") ? encryptEmail(identifier) : null;
  const phoneData = identifier.includes("@") ? null : encryptPhone(identifier);

  const user = await prisma.user.findFirst({
    where: {
      OR: [
        emailData ? { emailBlindIndex: emailData.blindIndex } : undefined,
        phoneData ? { phoneBlindIndex: phoneData.blindIndex } : undefined
      ].filter(Boolean) as Array<{ emailBlindIndex?: string; phoneBlindIndex?: string }>
    }
  });

  if (!user || !verifyPassword(input.password, user.passwordHash)) {
    throw new Error("Invalid credentials");
  }

  const tokens = await issueAuthTokens(
    {
      id: user.id,
      role: user.role
    },
    request
  );

  return { user, tokens };
}
