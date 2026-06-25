import { NextRequest } from "next/server";

import { resolveAuthUser } from "@/lib/server/auth";
import { canAccessPharmacyArea } from "@/lib/server/permissions";
import { getOwnPharmacy, updateOwnPharmacy } from "@/lib/server/pharmacies";

export const runtime = "nodejs";

export async function GET(request: NextRequest) {
  const auth = await resolveAuthUser(request);
  if (!auth) {
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  }

  if (!canAccessPharmacyArea(auth.role)) {
    return Response.json({ error: "Forbidden" }, { status: 403 });
  }

  const pharmacy = await getOwnPharmacy(auth.id);
  return Response.json({ pharmacy });
}

export async function PATCH(request: NextRequest) {
  const auth = await resolveAuthUser(request);
  if (!auth) {
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  }

  if (!canAccessPharmacyArea(auth.role)) {
    return Response.json({ error: "Forbidden" }, { status: 403 });
  }

  const body = (await request.json()) as {
    publicName?: string;
    cnpj?: string | null;
    whatsappPhone?: string | null;
    deliveryRadiusMeters?: number;
    averagePreparationMinutes?: number;
  };

  const pharmacy = await updateOwnPharmacy(auth.id, {
    publicName: body.publicName,
    cnpj: body.cnpj,
    whatsappPhone: body.whatsappPhone,
    deliveryRadiusMeters: body.deliveryRadiusMeters,
    averagePreparationMinutes: body.averagePreparationMinutes
  });

  return Response.json({ pharmacy });
}
