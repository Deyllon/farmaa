import { type User } from "@prisma/client";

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
