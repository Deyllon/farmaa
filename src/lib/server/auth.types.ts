import { type User } from "@prisma/client";

export type AuthAccountType = "customer" | "pharmacy";

export type RegisterInput = {
  name?: string;
  email: string;
  phone: string;
  password: string;
  accountType: AuthAccountType;
  pharmacyName?: string;
  pharmacyCnpj?: string;
  pharmacyWhatsapp?: string;
  address?: RegisterAddressInput | null;
};

export type RegisterPhoneInput = {
  ddd: string;
  number: string;
};

export type RegisterAddressInput = {
  label?: string | null;
  postalCode?: string | null;
  street?: string | null;
  number?: string | null;
  complement?: string | null;
  district?: string | null;
  city?: string | null;
  state?: string | null;
  latitude?: number | null;
  longitude?: number | null;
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
