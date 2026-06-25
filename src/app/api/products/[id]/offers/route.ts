import { NextRequest } from "next/server";

import { listPublicOffersByProduct } from "@/lib/server/offers";
import type { PublicOfferDto } from "@/shared/api.types";

export const runtime = "nodejs";

export async function GET(_: NextRequest, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  const offers = await listPublicOffersByProduct(id);
  return Response.json({ offers } satisfies { offers: PublicOfferDto[] });
}
