import { NextRequest } from "next/server";
import { UserRole } from "@prisma/client";

import { getAdminDashboard } from "@/lib/server/admin-dashboard";
import { authorizeRequest } from "@/lib/server/route-auth";
import type { AdminDashboardDto } from "@/shared/api.types";

export const runtime = "nodejs";

export async function GET(request: NextRequest) {
  const authResult = await authorizeRequest(request, [UserRole.ADMIN]);
  if (authResult instanceof Response) {
    return authResult;
  }

  const dashboard = await getAdminDashboard();
  return Response.json({ dashboard } satisfies { dashboard: AdminDashboardDto });
}
