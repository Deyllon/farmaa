import { NextRequest } from "next/server";

import { listPublicOffersByProduct } from "@/lib/server/offers";

export const runtime = "nodejs";

export async function GET(_: NextRequest, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  const offers = await listPublicOffersByProduct(id);
  return Response.json({ offers });
}
