import { NextRequest } from "next/server";
import { ProductCategory, UserRole } from "@prisma/client";

import { createOwnCatalogItem } from "@/lib/server/catalog";
import { authorizeRequest } from "@/lib/server/route-auth";
import { parseEnumValue } from "@/lib/server/enum";

export const runtime = "nodejs";

export async function POST(request: NextRequest) {
  const authResult = await authorizeRequest(request, [UserRole.PHARMACY]);
  if (authResult instanceof Response) {
    return authResult;
  }

  const body = (await request.json()) as {
    productId?: string;
    name?: string;
    brand?: string | null;
    description?: string | null;
    category?: string;
    ean?: string | null;
    basePriceCents?: number;
    discountPercent?: number;
    stockQuantity?: number;
    isAvailable?: boolean;
  };

  if (!body.name?.trim() || typeof body.basePriceCents !== "number" || typeof body.stockQuantity !== "number") {
    return Response.json({ error: "Invalid catalog payload" }, { status: 400 });
  }

  const category =
    parseEnumValue(body.category ?? null, Object.values(ProductCategory)) ?? ProductCategory.OTHER;

  const result = await createOwnCatalogItem(authResult.auth.id, {
    productId: body.productId,
    name: body.name,
    brand: body.brand,
    description: body.description,
    category,
    ean: body.ean,
    basePriceCents: body.basePriceCents,
    discountPercent: body.discountPercent,
    stockQuantity: body.stockQuantity,
    isAvailable: body.isAvailable
  });

  return Response.json({ result }, { status: 201 });
}
