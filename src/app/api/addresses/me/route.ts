import { NextRequest } from "next/server";
import { UserRole } from "@prisma/client";

import { authorizeRequest } from "@/lib/server/route-auth";
import { createOwnAddress, listOwnAddresses } from "@/lib/server/addresses";
import type { UserAddressDto } from "@/shared/api.types";

export const runtime = "nodejs";

export async function GET(request: NextRequest) {
  const authResult = await authorizeRequest(request, [UserRole.CUSTOMER]);
  if (authResult instanceof Response) {
    return authResult;
  }

  const addresses = await listOwnAddresses(authResult.auth.id);
  return Response.json({ addresses } satisfies { addresses: UserAddressDto[] });
}

export async function POST(request: NextRequest) {
  const authResult = await authorizeRequest(request, [UserRole.CUSTOMER]);
  if (authResult instanceof Response) {
    return authResult;
  }

  const body = (await request.json()) as {
    label?: string | null;
    street?: string;
    number?: string | null;
    complement?: string | null;
    district?: string | null;
    city?: string;
    state?: string;
    postalCode?: string | null;
    latitude?: number | null;
    longitude?: number | null;
  };

  if (!body.street || !body.city || !body.state) {
    return Response.json({ error: "Address street, city and state are required" }, { status: 400 });
  }

  const address = await createOwnAddress(authResult.auth.id, {
    label: body.label,
    street: body.street,
    number: body.number,
    complement: body.complement,
    district: body.district,
    city: body.city,
    state: body.state,
    postalCode: body.postalCode,
    latitude: body.latitude,
    longitude: body.longitude
  });

  return Response.json({ address } satisfies { address: UserAddressDto }, { status: 201 });
}
