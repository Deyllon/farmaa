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

  const products = await prisma.product.findMany({
    where,
    orderBy: [{ status: "asc" }, { name: "asc" }]
  });

  return products.map(toView);
}
