import { NextRequest } from "next/server";

import { resolveAuthUser } from "@/lib/server/auth";
import { canAccessPharmacyArea } from "@/lib/server/permissions";
import { patchOwnOffer } from "@/lib/server/offers";

import type { PharmacyOfferUpdateBody } from "../../offers.types";

export const runtime = "nodejs";

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ offerId: string }> }
) {
  const auth = await resolveAuthUser(request);
  if (!auth) {
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  }

  if (!canAccessPharmacyArea(auth.role)) {
    return Response.json({ error: "Forbidden" }, { status: 403 });
  }

  const { offerId } = await context.params;
  const body = (await request.json()) as PharmacyOfferUpdateBody;

  const offer = await patchOwnOffer(auth.id, offerId, {
    priceCents: body.priceCents,
    stockQuantity: body.stockQuantity,
    reservedQuantity: body.reservedQuantity,
    isAvailable: body.isAvailable
  });

  return Response.json({ offer });
}
