import "server-only";

import { PharmacyStatus, ProductStatus } from "@prisma/client";

import { prisma } from "@/lib/prisma";
import { assertValidStock } from "@/lib/server/offers";
import { createUniqueProductSlug } from "@/lib/server/slug";

import type { PharmacyCatalogCreateInput } from "./catalog.types";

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

function normalizeDiscountPercent(value: number | undefined): number {
  if (typeof value !== "number" || !Number.isFinite(value)) {
    return 0;
  }

  return Math.min(Math.max(Math.round(value), 0), 95);
}

function calcFinalPriceCents(basePriceCents: number, discountPercent: number): number {
  return Math.max(Math.round(basePriceCents * (1 - discountPercent / 100)), 0);
}

export async function createOwnCatalogItem(ownerId: string, input: PharmacyCatalogCreateInput) {
  const pharmacy = await assertOwnApprovedPharmacy(ownerId);
  assertValidStock(input.stockQuantity, 0);

  if (!Number.isInteger(input.basePriceCents) || input.basePriceCents <= 0) {
    throw new Error("Base price must be greater than zero");
  }

  const discountPercent = normalizeDiscountPercent(input.discountPercent);
  const finalPriceCents = calcFinalPriceCents(input.basePriceCents, discountPercent);

  return prisma.$transaction(async (tx) => {
    const product = input.productId
      ? await tx.product.findUnique({
          where: { id: input.productId }
        })
      : await tx.product.create({
          data: {
            name: input.name.trim(),
            slug: await createUniqueProductSlug(input.name),
            description: input.description?.trim() || null,
            brand: input.brand?.trim() || null,
            ean: input.ean?.trim() || null,
            category: input.category,
            status: ProductStatus.ACTIVE
          }
        });

    if (!product) {
      throw new Error("Product not found");
    }

    if (product.status !== ProductStatus.ACTIVE) {
      throw new Error("Product must be active");
    }

    const existingOffer = await tx.pharmacyOffer.findFirst({
      where: {
        pharmacyId: pharmacy.id,
        productId: product.id
      },
      select: { id: true }
    });

    if (existingOffer) {
      throw new Error("Produto ja existe no catalogo da farmacia.");
    }

    const offer = await tx.pharmacyOffer.create({
      data: {
        pharmacyId: pharmacy.id,
        productId: product.id,
        priceCents: finalPriceCents,
        stockQuantity: input.stockQuantity,
        reservedQuantity: 0,
        isAvailable: input.isAvailable ?? true
      }
    });

    return {
      product,
      offer,
      discountPercent,
      basePriceCents: input.basePriceCents,
      finalPriceCents
    };
  });
}
