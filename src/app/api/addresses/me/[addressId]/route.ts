import { NextRequest } from "next/server";
import { UserRole } from "@prisma/client";

import { authorizeRequest } from "@/lib/server/route-auth";
import { deleteOwnAddress, updateOwnAddress } from "@/lib/server/addresses";
import type { UserAddressDto } from "@/shared/api.types";

export const runtime = "nodejs";

export async function PATCH(request: NextRequest, context: { params: Promise<{ addressId: string }> }) {
  const authResult = await authorizeRequest(request, [UserRole.CUSTOMER]);
  if (authResult instanceof Response) {
    return authResult;
  }

  const { addressId } = await context.params;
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

  const address = await updateOwnAddress(authResult.auth.id, addressId, {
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

  return Response.json({ address } satisfies { address: UserAddressDto });
}

export async function DELETE(request: NextRequest, context: { params: Promise<{ addressId: string }> }) {
  const authResult = await authorizeRequest(request, [UserRole.CUSTOMER]);
  if (authResult instanceof Response) {
    return authResult;
  }

  const { addressId } = await context.params;
  await deleteOwnAddress(authResult.auth.id, addressId);
  return Response.json({ ok: true });
}
