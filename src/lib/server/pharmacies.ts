import "server-only";

import { PharmacyStatus, UserRole } from "@prisma/client";

import { prisma } from "@/lib/prisma";
import { encryptDocument, encryptPhone } from "@/lib/server/pii";
import { assertRole } from "@/lib/server/permissions";
import { toDbBytes } from "@/lib/server/bytes";
import { createUniquePharmacySlug } from "@/lib/server/slug";

import type {
  PharmacyOnboardingView,
  PharmacyPatch,
  PharmacySecretViewSource,
  PharmacyUpdateInput
} from "./pharmacies.types";

function toView(pharmacy: PharmacySecretViewSource): PharmacyOnboardingView {
  return {
    id: pharmacy.id,
    publicName: pharmacy.publicName,
    slug: pharmacy.slug,
    status: pharmacy.status,
    deliveryRadiusMeters: pharmacy.deliveryRadiusMeters,
    averagePreparationMinutes: pharmacy.averagePreparationMinutes,
    hasCnpj: Boolean(pharmacy.cnpjCiphertext),
    hasWhatsappPhone: Boolean(pharmacy.whatsappPhoneCiphertext)
  };
}

export async function getOwnPharmacy(ownerId: string): Promise<PharmacyOnboardingView | null> {
  const pharmacy = await prisma.pharmacy.findFirst({
    where: { ownerId },
    select: {
      id: true,
      publicName: true,
      slug: true,
      status: true,
      deliveryRadiusMeters: true,
      averagePreparationMinutes: true,
      cnpjCiphertext: true,
      whatsappPhoneCiphertext: true
    }
  });

  return pharmacy ? toView(pharmacy) : null;
}

export function buildPharmacyPatch(input: PharmacyUpdateInput) {
  const data: PharmacyPatch = {};

  if (input.publicName !== undefined) {
    const publicName = input.publicName.trim();
    data.publicName = publicName;
  }

  if (input.cnpj !== undefined) {
    if (input.cnpj === null || input.cnpj.trim() === "") {
      data.cnpjCiphertext = null;
      data.cnpjBlindIndex = null;
    } else {
      const encrypted = encryptDocument(input.cnpj);
      data.cnpjCiphertext = toDbBytes(encrypted.ciphertext);
      data.cnpjBlindIndex = encrypted.blindIndex;
    }
  }

  if (input.whatsappPhone !== undefined) {
    if (input.whatsappPhone === null || input.whatsappPhone.trim() === "") {
      data.whatsappPhoneCiphertext = null;
      data.whatsappPhoneBlindIndex = null;
    } else {
      const encrypted = encryptPhone(input.whatsappPhone);
      data.whatsappPhoneCiphertext = toDbBytes(encrypted.ciphertext);
      data.whatsappPhoneBlindIndex = encrypted.blindIndex;
    }
  }

  if (typeof input.deliveryRadiusMeters === "number") {
    data.deliveryRadiusMeters = input.deliveryRadiusMeters;
  }

  if (typeof input.averagePreparationMinutes === "number") {
    data.averagePreparationMinutes = input.averagePreparationMinutes;
  }

  return data;
}

export async function updateOwnPharmacy(ownerId: string, input: PharmacyUpdateInput): Promise<PharmacyOnboardingView> {
  const current = await prisma.pharmacy.findFirst({
    where: { ownerId },
    select: { id: true, publicName: true, slug: true }
  });

  if (!current) {
    throw new Error("Pharmacy not found");
  }

  const patch = buildPharmacyPatch(input);
  if (patch.publicName) {
    patch.slug = await createUniquePharmacySlug(patch.publicName);
  }

  const pharmacy = await prisma.pharmacy.update({
    where: { id: current.id },
    data: patch,
    select: {
      id: true,
      publicName: true,
      slug: true,
      status: true,
      deliveryRadiusMeters: true,
      averagePreparationMinutes: true,
      cnpjCiphertext: true,
      whatsappPhoneCiphertext: true
    }
  });

  return toView(pharmacy);
}

export async function approvePharmacy(pharmacyId: string, actorRole: UserRole): Promise<PharmacyOnboardingView> {
  assertRole(actorRole, UserRole.ADMIN);

  const current = await prisma.pharmacy.findUnique({
    where: { id: pharmacyId },
    select: { id: true, cnpjCiphertext: true, whatsappPhoneCiphertext: true }
  });

  if (!current) {
    throw new Error("Pharmacy not found");
  }

  if (!current.cnpjCiphertext || !current.whatsappPhoneCiphertext) {
    throw new Error("Pharmacy profile incomplete");
  }

  const pharmacy = await prisma.pharmacy.update({
    where: { id: pharmacyId },
    data: { status: PharmacyStatus.APPROVED },
    select: {
      id: true,
      publicName: true,
      slug: true,
      status: true,
      deliveryRadiusMeters: true,
      averagePreparationMinutes: true,
      cnpjCiphertext: true,
      whatsappPhoneCiphertext: true
    }
  });

  return toView(pharmacy);
}

export async function listPendingPharmacies() {
  return prisma.pharmacy.findMany({
    where: { status: PharmacyStatus.PENDING },
    select: {
      id: true,
      publicName: true,
      slug: true,
      status: true,
      deliveryRadiusMeters: true,
      averagePreparationMinutes: true
    },
    orderBy: { createdAt: "asc" }
  });
}
