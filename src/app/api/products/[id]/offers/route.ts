import { NextRequest } from "next/server";

import { listPublicOffersByProduct } from "@/lib/server/offers";
import type { PublicOfferDto } from "@/shared/api.types";

export const runtime = "nodejs";

function parseCoordinate(value: string | null): number | null {
  if (value === null) {
    return null;
  }

  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
}

export async function GET(request: NextRequest, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  const latitude = parseCoordinate(request.nextUrl.searchParams.get("customerLatitude"));
  const longitude = parseCoordinate(request.nextUrl.searchParams.get("customerLongitude"));

  const offers = await listPublicOffersByProduct(
    id,
    latitude !== null && longitude !== null
      ? {
          latitude,
          longitude
        }
      : undefined
  );
  return Response.json({ offers } satisfies { offers: PublicOfferDto[] });
}
