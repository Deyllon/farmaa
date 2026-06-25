import { NextRequest } from "next/server";
import { UserRole } from "@prisma/client";

import { approvePharmacy } from "@/lib/server/pharmacies";
import { authorizeRequest } from "@/lib/server/route-auth";

export const runtime = "nodejs";

export async function POST(request: NextRequest, context: { params: Promise<{ id: string }> }) {
  const authResult = await authorizeRequest(request, [UserRole.ADMIN]);
  if (authResult instanceof Response) {
    return authResult;
  }

  const { id } = await context.params;
  try {
    const pharmacy = await approvePharmacy(id, authResult.auth.role);
    return Response.json({ pharmacy });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unable to approve pharmacy";
    const status = message === "Pharmacy not found" ? 404 : 400;
    return Response.json({ error: message }, { status });
  }
}
