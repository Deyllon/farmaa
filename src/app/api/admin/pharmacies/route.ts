import { NextRequest } from "next/server";

import { listPendingPharmacies } from "@/lib/server/pharmacies";
import { authorizeRequest } from "@/lib/server/route-auth";
import { UserRole } from "@prisma/client";

export const runtime = "nodejs";

export async function GET(request: NextRequest) {
  const authResult = await authorizeRequest(request, [UserRole.ADMIN]);
  if (authResult instanceof Response) {
    return authResult;
  }

  const pharmacies = await listPendingPharmacies();
  return Response.json({ pharmacies });
}
