import { NextRequest } from "next/server";
import { UserRole } from "@prisma/client";

import { confirmOwnOrder } from "@/lib/server/orders";
import { authorizeRequest } from "@/lib/server/route-auth";

export const runtime = "nodejs";

export async function POST(request: NextRequest, context: { params: Promise<{ orderId: string }> }) {
  const authResult = await authorizeRequest(request, [UserRole.PHARMACY, UserRole.ADMIN]);
  if (authResult instanceof Response) {
    return authResult;
  }

  const { orderId } = await context.params;
  const order = await confirmOwnOrder(orderId, authResult.auth.id);

  return Response.json({ order });
}
