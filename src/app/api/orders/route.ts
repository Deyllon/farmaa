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
    items?: Array<{
      offerId?: string;
      quantity?: number;
    }>;
    deliveryAddressId?: string;
    clientRequestId?: string;
  };

  if (!Array.isArray(body.items) || body.items.length === 0) {
    return Response.json({ error: "Invalid order payload" }, { status: 400 });
  }

  if (!body.deliveryAddressId?.trim()) {
    return Response.json({ error: "Delivery address is required" }, { status: 400 });
  }

  const order = await createOrderFromOffer(
    {
      items: body.items.map((item) => ({
        offerId: item.offerId ?? "",
        quantity: typeof item.quantity === "number" ? item.quantity : 0
      })),
      deliveryAddressId: body.deliveryAddressId,
      clientRequestId: body.clientRequestId
    },
    authResult.auth.id
  );

  return Response.json({ order } satisfies { order: OrderResultDto }, { status: 201 });
}
