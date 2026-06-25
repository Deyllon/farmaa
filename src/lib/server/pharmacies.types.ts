import { type PharmacyStatus } from "@prisma/client";

export type PharmacyUpdateInput = {
  publicName?: string;
  cnpj?: string | null;
  whatsappPhone?: string | null;
  deliveryRadiusMeters?: number;
  averagePreparationMinutes?: number;
  location?: PharmacyLocationInput;
};

export type PharmacyLocationInput = {
  street?: string;
  number?: string | null;
  complement?: string | null;
  district?: string | null;
  city?: string;
  state?: string;
  postalCode?: string | null;
  latitude?: number | null;
  longitude?: number | null;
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
  hasLocation: boolean;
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
  addresses: Array<{
    latitude: unknown;
    longitude: unknown;
  }>;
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
