import { NextRequest } from "next/server";

import { resolveAuthUser } from "@/lib/server/auth";
import { canAccessAdminArea } from "@/lib/server/permissions";
import { approvePharmacy } from "@/lib/server/pharmacies";

export const runtime = "nodejs";

export async function POST(request: NextRequest, context: { params: Promise<{ id: string }> }) {
  const auth = await resolveAuthUser(request);
  if (!auth) {
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  }

  if (!canAccessAdminArea(auth.role)) {
    return Response.json({ error: "Forbidden" }, { status: 403 });
  }

  const { id } = await context.params;
  try {
    const pharmacy = await approvePharmacy(id, auth.role);
    return Response.json({ pharmacy });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unable to approve pharmacy";
    const status = message === "Pharmacy not found" ? 404 : 400;
    return Response.json({ error: message }, { status });
  }
}
