import { NextRequest } from "next/server";
import { UserRole } from "@prisma/client";

import { createOrderFromOffer } from "@/lib/server/orders";
import { authorizeRequest } from "@/lib/server/route-auth";
import type { OrderResultDto } from "@/shared/api.types";

export const runtime = "nodejs";

export async function POST(request: NextRequest) {
  const authResult = await authorizeRequest(request, [UserRole.CUSTOMER]);
  if (authResult instanceof Response) {
    return authResult;
  }

  const body = (await request.json()) as {
    offerId?: string;
    quantity?: number;
    customerLatitude?: number;
    customerLongitude?: number;
    clientRequestId?: string;
  };

  if (!body.offerId || typeof body.quantity !== "number") {
    return Response.json({ error: "Invalid order payload" }, { status: 400 });
  }

  if (typeof body.customerLatitude !== "number" || typeof body.customerLongitude !== "number") {
    return Response.json({ error: "Customer location is required" }, { status: 400 });
  }

  const order = await createOrderFromOffer(
    {
      offerId: body.offerId,
      quantity: body.quantity,
      customerLatitude: body.customerLatitude,
      customerLongitude: body.customerLongitude,
      clientRequestId: body.clientRequestId
    },
    authResult.auth.id
  );

  return Response.json({ order } satisfies { order: OrderResultDto }, { status: 201 });
}
