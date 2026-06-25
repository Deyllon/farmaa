import { NextRequest } from "next/server";

import { getOrderForActor } from "@/lib/server/orders";
import { authorizeRequest } from "@/lib/server/route-auth";
import type { OrderResultDto } from "@/shared/api.types";

export const runtime = "nodejs";

export async function GET(request: NextRequest, context: { params: Promise<{ id: string }> }) {
  const authResult = await authorizeRequest(request);
  if (authResult instanceof Response) {
    return authResult;
  }

  const { id } = await context.params;
  const order = await getOrderForActor(id, authResult.auth.id, authResult.auth.role);
  return Response.json({ order } satisfies { order: OrderResultDto });
}
