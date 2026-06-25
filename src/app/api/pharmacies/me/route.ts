import { NextRequest } from "next/server";
import { UserRole } from "@prisma/client";

import { getOwnPharmacy, updateOwnPharmacy } from "@/lib/server/pharmacies";
import { authorizeRequest } from "@/lib/server/route-auth";

export const runtime = "nodejs";

export async function GET(request: NextRequest) {
  const authResult = await authorizeRequest(request, [UserRole.PHARMACY, UserRole.ADMIN]);
  if (authResult instanceof Response) {
    return authResult;
  }

  const pharmacy = await getOwnPharmacy(authResult.auth.id);
  return Response.json({ pharmacy });
}

export async function PATCH(request: NextRequest) {
  const authResult = await authorizeRequest(request, [UserRole.PHARMACY, UserRole.ADMIN]);
  if (authResult instanceof Response) {
    return authResult;
  }

  const body = (await request.json()) as {
    publicName?: string;
    cnpj?: string | null;
    whatsappPhone?: string | null;
    deliveryRadiusMeters?: number;
    averagePreparationMinutes?: number;
    location?: {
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
  };

  const pharmacy = await updateOwnPharmacy(authResult.auth.id, {
    publicName: body.publicName,
    cnpj: body.cnpj,
    whatsappPhone: body.whatsappPhone,
    deliveryRadiusMeters: body.deliveryRadiusMeters,
    averagePreparationMinutes: body.averagePreparationMinutes,
    location: body.location
  });

  return Response.json({ pharmacy });
}
