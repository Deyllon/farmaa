import "server-only";

import { prisma } from "@/lib/prisma";
import { encryptText } from "@/lib/server/crypto";
import { toDbBytes } from "@/lib/server/bytes";

import type { AddressOwnerInput, AddressUpdateInput, AddressUpsertInput, AddressView } from "./addresses.types";

function toView(address: {
  id: string;
  label: string | null;
  city: string;
  state: string;
  latitude: unknown;
  longitude: unknown;
}): AddressView {
  return {
    id: address.id,
    label: address.label,
    city: address.city,
    state: address.state,
    hasCoordinates: address.latitude !== null && address.longitude !== null,
    latitude: address.latitude === null ? null : Number(address.latitude),
    longitude: address.longitude === null ? null : Number(address.longitude)
  };
}

function encryptOptionalValue(value: string | null | undefined) {
  if (value === undefined || value === null || value.trim() === "") {
    return null;
  }

  return toDbBytes(encryptText(value.trim()));
}

function buildAddressData(input: AddressUpsertInput) {
  return {
    label: input.label?.trim() || "Principal",
    streetCiphertext: toDbBytes(encryptText(input.street.trim())),
    numberCiphertext: encryptOptionalValue(input.number),
    complementCiphertext: encryptOptionalValue(input.complement),
    districtCiphertext: encryptOptionalValue(input.district),
    city: input.city.trim(),
    state: input.state.trim(),
    postalCodeCiphertext: encryptOptionalValue(input.postalCode),
    latitude: input.latitude ?? null,
    longitude: input.longitude ?? null
  };
}

async function createAddressRecord(owner: AddressOwnerInput, input: AddressUpsertInput): Promise<AddressView> {
  const address = await prisma.address.create({
    data: {
      ...owner,
      ...buildAddressData(input)
    },
    select: {
      id: true,
      label: true,
      city: true,
      state: true,
      latitude: true,
      longitude: true
    }
  });

  return toView(address);
}

export async function listOwnAddresses(userId: string): Promise<AddressView[]> {
  const addresses = await prisma.address.findMany({
    where: { userId },
    select: {
      id: true,
      label: true,
      city: true,
      state: true,
      latitude: true,
      longitude: true
    },
    orderBy: { createdAt: "desc" }
  });

  return addresses.map(toView);
}

export async function createOwnAddress(userId: string, input: AddressUpsertInput): Promise<AddressView> {
  return createAddressRecord({ userId }, input);
}

export async function createPharmacyAddress(pharmacyId: string, input: AddressUpsertInput): Promise<AddressView> {
  return createAddressRecord({ pharmacyId }, input);
}

export async function updateOwnAddress(
  userId: string,
  addressId: string,
  input: AddressUpdateInput
): Promise<AddressView> {
  const current = await prisma.address.findFirst({
    where: { id: addressId, userId },
    select: { id: true }
  });

  if (!current) {
    throw new Error("Address not found");
  }

  const address = await prisma.address.update({
    where: { id: current.id },
    data: buildAddressData(input),
    select: {
      id: true,
      label: true,
      city: true,
      state: true,
      latitude: true,
      longitude: true
    }
  });

  return toView(address);
}

export async function deleteOwnAddress(userId: string, addressId: string): Promise<void> {
  const current = await prisma.address.findFirst({
    where: { id: addressId, userId },
    select: { id: true }
  });

  if (!current) {
    throw new Error("Address not found");
  }

  await prisma.address.delete({
    where: { id: current.id }
  });
}
