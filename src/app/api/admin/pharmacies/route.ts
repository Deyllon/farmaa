import { NextRequest } from "next/server";

import { resolveAuthUser } from "@/lib/server/auth";
import { canAccessAdminArea } from "@/lib/server/permissions";
import { listPendingPharmacies } from "@/lib/server/pharmacies";

export const runtime = "nodejs";

export async function GET(request: NextRequest) {
  const auth = await resolveAuthUser(request);
  if (!auth) {
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  }

  if (!canAccessAdminArea(auth.role)) {
    return Response.json({ error: "Forbidden" }, { status: 403 });
  }

  const pharmacies = await listPendingPharmacies();
  return Response.json({ pharmacies });
}
