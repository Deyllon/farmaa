import "server-only";

import { ProductCategory, ProductStatus, type Prisma } from "@prisma/client";

import { prisma } from "@/lib/prisma";
import { slugify } from "@/lib/server/slug";

import type { ProductListFilters, ProductView } from "./products.types";

export function createProductSlug(name: string): string {
  return slugify(name);
}

function toView(product: {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  brand: string | null;
  ean: string | null;
  category: ProductCategory;
  status: ProductStatus;
}): ProductView {
  return product;
}

export async function listProducts(filters: ProductListFilters = {}): Promise<ProductView[]> {
  const where: Prisma.ProductWhereInput = {};

  if (filters.status) {
    where.status = filters.status;
  }

  if (filters.category) {
    where.category = filters.category;
  }

  if (filters.query?.trim()) {
    const query = filters.query.trim();
    where.OR = [
      { name: { contains: query, mode: "insensitive" } },
      { brand: { contains: query, mode: "insensitive" } },
      { ean: { contains: query, mode: "insensitive" } }
    ];
  }

  if (filters.featured) {
    const bestSellers = await prisma.orderItem.groupBy({
      by: ["offerId"],
      _sum: {
        quantity: true
      },
      orderBy: {
        _sum: {
          quantity: "desc"
        }
      },
      take: 24
    });

    const offers = await prisma.pharmacyOffer.findMany({
      where: {
        id: { in: bestSellers.map((item) => item.offerId) },
        product: where
      },
      select: {
        id: true,
        productId: true
      }
    });

    const productIdsByOffer = new Map(offers.map((offer) => [offer.id, offer.productId]));
    const rankedProductIds = Array.from(
      new Set(bestSellers.map((item) => productIdsByOffer.get(item.offerId)).filter((value): value is string => Boolean(value)))
    );

    if (rankedProductIds.length > 0) {
      const products = await prisma.product.findMany({
        where: {
          ...where,
          id: { in: rankedProductIds }
        }
      });

      const rankById = new Map(rankedProductIds.map((id, index) => [id, index]));
      return products
        .sort((left, right) => (rankById.get(left.id) ?? 999) - (rankById.get(right.id) ?? 999))
        .map(toView);
    }
  }

  const products = await prisma.product.findMany({
    where,
    orderBy: [{ status: "asc" }, { name: "asc" }],
    take: filters.featured ? 8 : undefined
  });

  return products.map(toView);
}
