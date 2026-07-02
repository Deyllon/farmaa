import "server-only";

import { PharmacyStatus, UserRole } from "@prisma/client";

import { prisma } from "@/lib/prisma";
import { encryptText } from "@/lib/server/crypto";
import { encryptDocument, encryptPhone } from "@/lib/server/pii";
import { assertRole } from "@/lib/server/permissions";
import { toDbBytes } from "@/lib/server/bytes";
import { createUniquePharmacySlug } from "@/lib/server/slug";
import { resolveAddressCoordinates } from "@/lib/server/geo";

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
    hasWhatsappPhone: Boolean(pharmacy.whatsappPhoneCiphertext),
    hasLocation: pharmacy.addresses.some((address) => address.latitude !== null && address.longitude !== null)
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
      whatsappPhoneCiphertext: true,
      addresses: {
        select: {
          latitude: true,
          longitude: true
        },
        take: 1
      }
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

  if (input.location) {
    const location = input.location;
    const existingAddress = await prisma.address.findFirst({
      where: { pharmacyId: current.id },
      select: { id: true }
    });
    const resolvedCoordinates = await resolveAddressCoordinates({
      street: location.street?.trim() || "",
      number: location.number,
      district: location.district,
      city: location.city?.trim() || "",
      state: location.state?.trim() || "",
      postalCode: location.postalCode,
      latitude: location.latitude,
      longitude: location.longitude
    });

    const addressData = {
      label: "Principal",
      streetCiphertext: toDbBytes(encryptText(location.street?.trim() || "")),
      numberCiphertext:
        location.number === undefined || location.number === null || location.number.trim() === ""
          ? null
          : toDbBytes(encryptText(location.number.trim())),
      complementCiphertext:
        location.complement === undefined || location.complement === null || location.complement.trim() === ""
          ? null
          : toDbBytes(encryptText(location.complement.trim())),
      districtCiphertext:
        location.district === undefined || location.district === null || location.district.trim() === ""
          ? null
          : toDbBytes(encryptText(location.district.trim())),
      city: location.city?.trim() || "",
      state: location.state?.trim() || "",
      postalCodeCiphertext:
        location.postalCode === undefined || location.postalCode === null || location.postalCode.trim() === ""
          ? null
          : toDbBytes(encryptText(location.postalCode.trim())),
      latitude: resolvedCoordinates.latitude,
      longitude: resolvedCoordinates.longitude
    };

    if (existingAddress) {
      await prisma.address.update({
        where: { id: existingAddress.id },
        data: addressData
      });
    } else {
      await prisma.address.create({
        data: {
          pharmacyId: current.id,
          ...addressData
        }
      });
    }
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
      whatsappPhoneCiphertext: true,
      addresses: {
        select: {
          latitude: true,
          longitude: true
        },
        take: 1
      }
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
      whatsappPhoneCiphertext: true,
      addresses: {
        select: {
          latitude: true,
          longitude: true
        },
        take: 1
      }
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
      averagePreparationMinutes: true,
      createdAt: true
    },
    orderBy: { createdAt: "asc" }
  });
}
