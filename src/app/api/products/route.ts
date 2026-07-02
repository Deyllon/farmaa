import { ProductCategory, ProductStatus } from "@prisma/client";
import { NextRequest } from "next/server";

import { parseEnumValue } from "@/lib/server/enum";
import { listProducts } from "@/lib/server/products";
import type { PublicProductDto } from "@/shared/api.types";

export const runtime = "nodejs";

export async function GET(request: NextRequest) {
  const query = request.nextUrl.searchParams.get("query") ?? undefined;
  const category = parseEnumValue(request.nextUrl.searchParams.get("category"), Object.values(ProductCategory));
  const status = parseEnumValue(request.nextUrl.searchParams.get("status"), Object.values(ProductStatus)) ?? ProductStatus.ACTIVE;
  const featured = request.nextUrl.searchParams.get("featured") === "true";

  const products = await listProducts({
    query,
    category,
    status,
    featured
  });

  return Response.json({ products } satisfies { products: PublicProductDto[] });
}
