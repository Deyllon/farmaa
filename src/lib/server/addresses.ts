import "server-only";

import { prisma } from "@/lib/prisma";
import { encryptText } from "@/lib/server/crypto";
import { toDbBytes } from "@/lib/server/bytes";
import { resolveAddressCoordinates } from "@/lib/server/geo";
import { decryptPiiField } from "@/lib/server/pii";

import type { AddressOwnerInput, AddressUpdateInput, AddressUpsertInput, AddressView } from "./addresses.types";

function toView(address: {
  id: string;
  label: string | null;
  streetCiphertext: Uint8Array<ArrayBufferLike>;
  numberCiphertext: Uint8Array<ArrayBufferLike> | null;
  complementCiphertext: Uint8Array<ArrayBufferLike> | null;
  city: string;
  state: string;
  latitude: unknown;
  longitude: unknown;
}): AddressView {
  return {
    id: address.id,
    label: address.label,
    street: decryptPiiField(Buffer.from(address.streetCiphertext)),
    number: address.numberCiphertext ? decryptPiiField(Buffer.from(address.numberCiphertext)) : null,
    complement: address.complementCiphertext ? decryptPiiField(Buffer.from(address.complementCiphertext)) : null,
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

async function buildAddressData(input: AddressUpsertInput) {
  const coordinates = await resolveAddressCoordinates({
    label: input.label,
    street: input.street,
    number: input.number,
    district: input.district,
    city: input.city,
    state: input.state,
    postalCode: input.postalCode,
    latitude: input.latitude,
    longitude: input.longitude
  });

  return {
    label: input.label?.trim() || "Principal",
    streetCiphertext: toDbBytes(encryptText(input.street.trim())),
    numberCiphertext: encryptOptionalValue(input.number),
    complementCiphertext: encryptOptionalValue(input.complement),
    districtCiphertext: encryptOptionalValue(input.district),
    city: input.city.trim(),
    state: input.state.trim(),
    postalCodeCiphertext: encryptOptionalValue(input.postalCode),
    latitude: coordinates.latitude,
    longitude: coordinates.longitude
  };
}

async function createAddressRecord(owner: AddressOwnerInput, input: AddressUpsertInput): Promise<AddressView> {
  const address = await prisma.address.create({
    data: {
      ...owner,
      ...(await buildAddressData(input))
    },
    select: {
      id: true,
      label: true,
      streetCiphertext: true,
      numberCiphertext: true,
      complementCiphertext: true,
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
      streetCiphertext: true,
      numberCiphertext: true,
      complementCiphertext: true,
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
    data: await buildAddressData(input),
    select: {
      id: true,
      label: true,
      streetCiphertext: true,
      numberCiphertext: true,
      complementCiphertext: true,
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
