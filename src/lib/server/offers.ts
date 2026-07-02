import "server-only";

import { PharmacyStatus, ProductStatus } from "@prisma/client";

import { prisma } from "@/lib/prisma";
import { distanceMetersBetween, estimateDeliveryMinutes } from "@/lib/server/geo";
import type { PublicOfferDto } from "@/shared/api.types";

import type { PharmacyOfferUpdateInput, PharmacyOfferUpsertInput, PharmacyOfferView } from "./offers.types";

export function availableQuantity(stockQuantity: number, reservedQuantity: number): number {
  return Math.max(stockQuantity - reservedQuantity, 0);
}

export function assertValidStock(stockQuantity: number, reservedQuantity: number): void {
  if (stockQuantity < 0 || reservedQuantity < 0) {
    throw new Error("Invalid stock");
  }

  if (reservedQuantity > stockQuantity) {
    throw new Error("Reserved quantity cannot exceed stock");
  }
}

function toView(offer: {
  id: string;
  pharmacyId: string;
  productId: string;
  priceCents: number;
  stockQuantity: number;
  reservedQuantity: number;
  isAvailable: boolean;
  product: {
    name: string;
    slug: string;
    category: string;
    status: string;
  };
}): PharmacyOfferView {
  return {
    id: offer.id,
    pharmacyId: offer.pharmacyId,
    productId: offer.productId,
    productName: offer.product.name,
    productSlug: offer.product.slug,
    productCategory: offer.product.category as PharmacyOfferView["productCategory"],
    productStatus: offer.product.status as PharmacyOfferView["productStatus"],
    priceCents: offer.priceCents,
    stockQuantity: offer.stockQuantity,
    reservedQuantity: offer.reservedQuantity,
    availableQuantity: availableQuantity(offer.stockQuantity, offer.reservedQuantity),
    isAvailable: offer.isAvailable
  };
}

async function assertOwnApprovedPharmacy(ownerId: string) {
  const pharmacy = await prisma.pharmacy.findFirst({
    where: { ownerId },
    select: { id: true, status: true }
  });

  if (!pharmacy) {
    throw new Error("Pharmacy not found");
  }

  if (pharmacy.status !== PharmacyStatus.APPROVED) {
    throw new Error("Pharmacy must be approved");
  }

  return pharmacy;
}

export async function listOwnOffers(ownerId: string): Promise<PharmacyOfferView[]> {
  const pharmacy = await assertOwnApprovedPharmacy(ownerId);
  const offers = await prisma.pharmacyOffer.findMany({
    where: { pharmacyId: pharmacy.id },
    include: { product: true },
    orderBy: [{ isAvailable: "desc" }, { updatedAt: "desc" }]
  });

  return offers.map(toView);
}

export async function upsertOwnOffer(
  ownerId: string,
  input: PharmacyOfferUpsertInput
): Promise<PharmacyOfferView> {
  const pharmacy = await assertOwnApprovedPharmacy(ownerId);
  const product = await prisma.product.findUnique({
    where: { id: input.productId },
    select: { id: true, status: true }
  });

  if (!product) {
    throw new Error("Product not found");
  }

  if (product.status !== "ACTIVE") {
    throw new Error("Product must be active");
  }

  const stockQuantity = input.stockQuantity ?? 0;
  const reservedQuantity = input.reservedQuantity ?? 0;
  assertValidStock(stockQuantity, reservedQuantity);

  const offer = await prisma.pharmacyOffer.upsert({
    where: {
      pharmacyId_productId: {
        pharmacyId: pharmacy.id,
        productId: input.productId
      }
    },
    create: {
      pharmacyId: pharmacy.id,
      productId: input.productId,
      priceCents: input.priceCents,
      stockQuantity,
      reservedQuantity,
      isAvailable: input.isAvailable ?? true
    },
    update: {
      priceCents: input.priceCents,
      stockQuantity,
      reservedQuantity,
      isAvailable: input.isAvailable ?? true
    },
    include: { product: true }
  });

  return toView(offer);
}

export async function patchOwnOffer(
  ownerId: string,
  offerId: string,
  input: PharmacyOfferUpdateInput
): Promise<PharmacyOfferView> {
  const pharmacy = await assertOwnApprovedPharmacy(ownerId);
  const current = await prisma.pharmacyOffer.findFirst({
    where: { id: offerId, pharmacyId: pharmacy.id },
    include: { product: true }
  });

  if (!current) {
    throw new Error("Offer not found");
  }

  const stockQuantity = input.stockQuantity ?? current.stockQuantity;
  const reservedQuantity = input.reservedQuantity ?? current.reservedQuantity;
  assertValidStock(stockQuantity, reservedQuantity);

  const offer = await prisma.pharmacyOffer.update({
    where: { id: current.id },
    data: {
      priceCents: input.priceCents ?? current.priceCents,
      stockQuantity,
      reservedQuantity,
      isAvailable: input.isAvailable ?? current.isAvailable
    },
    include: { product: true }
  });

  return toView(offer);
}

export async function listPublicOffersByProduct(
  productId: string,
  customerLocation?: { latitude: number; longitude: number }
): Promise<PublicOfferDto[]> {
  const offers = await prisma.pharmacyOffer.findMany({
    where: {
      productId,
      isAvailable: true,
      product: { status: ProductStatus.ACTIVE },
      pharmacy: { status: PharmacyStatus.APPROVED }
    },
    include: {
      product: true,
      pharmacy: {
        select: {
          id: true,
          publicName: true,
          slug: true,
          deliveryRadiusMeters: true,
          averagePreparationMinutes: true,
          addresses: {
            where: {
              latitude: { not: null },
              longitude: { not: null }
            },
            select: {
              latitude: true,
              longitude: true
            },
            take: 1
          }
        }
      }
    },
    orderBy: [{ updatedAt: "desc" }]
  });

  return offers.map((offer) => {
    const pharmacyLocation = offer.pharmacy.addresses[0];
    const distanceMeters =
      customerLocation &&
      pharmacyLocation &&
      pharmacyLocation.latitude !== null &&
      pharmacyLocation.longitude !== null
        ? distanceMetersBetween(customerLocation, {
            latitude: Number(pharmacyLocation.latitude),
            longitude: Number(pharmacyLocation.longitude)
          })
        : null;
    const estimatedMinutes =
      distanceMeters === null ? null : estimateDeliveryMinutes(distanceMeters, offer.pharmacy.averagePreparationMinutes);

    return {
      id: offer.id,
      pharmacyId: offer.pharmacyId,
      productId: offer.productId,
      priceCents: offer.priceCents,
      stockQuantity: offer.stockQuantity,
      reservedQuantity: offer.reservedQuantity,
      availableQuantity: availableQuantity(offer.stockQuantity, offer.reservedQuantity),
      isAvailable: offer.isAvailable,
      product: {
        name: offer.product.name,
        slug: offer.product.slug,
        category: offer.product.category,
        status: offer.product.status
      },
      distanceMeters,
      estimatedMinutes,
      pharmacy: {
        id: offer.pharmacy.id,
        publicName: offer.pharmacy.publicName,
        slug: offer.pharmacy.slug,
        deliveryRadiusMeters: offer.pharmacy.deliveryRadiusMeters,
        averagePreparationMinutes: offer.pharmacy.averagePreparationMinutes
      }
    };
  });
}
