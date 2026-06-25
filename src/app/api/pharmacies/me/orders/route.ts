import { NextRequest } from "next/server";
import { OrderStatus, UserRole } from "@prisma/client";

import { listOwnPharmacyOrders } from "@/lib/server/orders";
import { authorizeRequest } from "@/lib/server/route-auth";
import type { PharmacyOrderDto } from "@/shared/api.types";

export const runtime = "nodejs";

function parseStatus(value: string | null): OrderStatus | undefined {
  if (!value) {
    return undefined;
  }

  return Object.values(OrderStatus).includes(value as OrderStatus) ? (value as OrderStatus) : undefined;
}

export async function GET(request: NextRequest) {
  const authResult = await authorizeRequest(request, [UserRole.PHARMACY, UserRole.ADMIN]);
  if (authResult instanceof Response) {
    return authResult;
  }

  const status = parseStatus(request.nextUrl.searchParams.get("status"));
  const orders = await listOwnPharmacyOrders(authResult.auth.id, status);
  return Response.json({ orders } satisfies { orders: PharmacyOrderDto[] });
}
