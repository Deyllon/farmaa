import { type PharmacyStatus } from "@prisma/client";

export type PharmacyUpdateInput = {
  publicName?: string;
  cnpj?: string | null;
  whatsappPhone?: string | null;
  deliveryRadiusMeters?: number;
  averagePreparationMinutes?: number;
};

export type PharmacyOnboardingView = {
  id: string;
  publicName: string;
  slug: string;
  status: PharmacyStatus;
  deliveryRadiusMeters: number;
  averagePreparationMinutes: number;
  hasCnpj: boolean;
  hasWhatsappPhone: boolean;
};

export type PharmacySecretViewSource = {
  id: string;
  publicName: string;
  slug: string;
  status: PharmacyStatus;
  deliveryRadiusMeters: number;
  averagePreparationMinutes: number;
  cnpjCiphertext: Uint8Array<ArrayBufferLike> | null;
  whatsappPhoneCiphertext: Uint8Array<ArrayBufferLike> | null;
};

export type PharmacyPatch = {
  publicName?: string;
  slug?: string;
  cnpjCiphertext?: Uint8Array<ArrayBuffer> | null;
  cnpjBlindIndex?: string | null;
  whatsappPhoneCiphertext?: Uint8Array<ArrayBuffer> | null;
  whatsappPhoneBlindIndex?: string | null;
  deliveryRadiusMeters?: number;
  averagePreparationMinutes?: number;
};
