import { NextRequest } from "next/server";
import { UserRole } from "@prisma/client";

import { patchOwnOffer } from "@/lib/server/offers";
import { authorizeRequest } from "@/lib/server/route-auth";

import type { PharmacyOfferUpdateBody } from "../../offers.types";

export const runtime = "nodejs";

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ offerId: string }> }
) {
  const authResult = await authorizeRequest(request, [UserRole.PHARMACY, UserRole.ADMIN]);
  if (authResult instanceof Response) {
    return authResult;
  }

  const { offerId } = await context.params;
  const body = (await request.json()) as PharmacyOfferUpdateBody;

  const offer = await patchOwnOffer(authResult.auth.id, offerId, {
    priceCents: body.priceCents,
    stockQuantity: body.stockQuantity,
    reservedQuantity: body.reservedQuantity,
    isAvailable: body.isAvailable
  });

  return Response.json({ offer });
}
