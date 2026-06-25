import { NextRequest } from "next/server";

import { resolveAuthUser } from "@/lib/server/auth";
import { canAccessPharmacyArea } from "@/lib/server/permissions";
import { listOwnOffers, upsertOwnOffer } from "@/lib/server/offers";

import type { PharmacyOfferUpsertBody } from "../offers.types";

export const runtime = "nodejs";

export async function GET(request: NextRequest) {
  const auth = await resolveAuthUser(request);
  if (!auth) {
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  }

  if (!canAccessPharmacyArea(auth.role)) {
    return Response.json({ error: "Forbidden" }, { status: 403 });
  }

  const offers = await listOwnOffers(auth.id);
  return Response.json({ offers });
}

export async function POST(request: NextRequest) {
  const auth = await resolveAuthUser(request);
  if (!auth) {
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  }

  if (!canAccessPharmacyArea(auth.role)) {
    return Response.json({ error: "Forbidden" }, { status: 403 });
  }

  const body = (await request.json()) as PharmacyOfferUpsertBody;
  if (!body.productId || typeof body.priceCents !== "number") {
    return Response.json({ error: "Invalid offer payload" }, { status: 400 });
  }

  const offer = await upsertOwnOffer(auth.id, {
    productId: body.productId,
    priceCents: body.priceCents,
    stockQuantity: body.stockQuantity,
    reservedQuantity: body.reservedQuantity,
    isAvailable: body.isAvailable
  });

  return Response.json({ offer }, { status: 201 });
}
