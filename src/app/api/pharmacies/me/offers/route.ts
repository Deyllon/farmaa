import { NextRequest } from "next/server";
import { UserRole } from "@prisma/client";

import { listOwnOffers, upsertOwnOffer } from "@/lib/server/offers";
import { authorizeRequest } from "@/lib/server/route-auth";

import type { PharmacyOfferUpsertBody } from "../offers.types";

export const runtime = "nodejs";

export async function GET(request: NextRequest) {
  const authResult = await authorizeRequest(request, [UserRole.PHARMACY, UserRole.ADMIN]);
  if (authResult instanceof Response) {
    return authResult;
  }

  const offers = await listOwnOffers(authResult.auth.id);
  return Response.json({ offers });
}

export async function POST(request: NextRequest) {
  const authResult = await authorizeRequest(request, [UserRole.PHARMACY, UserRole.ADMIN]);
  if (authResult instanceof Response) {
    return authResult;
  }

  const body = (await request.json()) as PharmacyOfferUpsertBody;
  if (!body.productId || typeof body.priceCents !== "number") {
    return Response.json({ error: "Invalid offer payload" }, { status: 400 });
  }

  const offer = await upsertOwnOffer(authResult.auth.id, {
    productId: body.productId,
    priceCents: body.priceCents,
    stockQuantity: body.stockQuantity,
    reservedQuantity: body.reservedQuantity,
    isAvailable: body.isAvailable
  });

  return Response.json({ offer }, { status: 201 });
}
