import { NextRequest } from "next/server";

import { buildAuthResponse, resolveAuthUserWithRefresh } from "@/lib/server/auth";
import type { AuthUserDto } from "@/shared/api.types";

export const runtime = "nodejs";

export async function GET(request: NextRequest) {
  const result = await resolveAuthUserWithRefresh(request);

  if (!result) {
    return Response.json({ user: null }, { status: 200 });
  }

  return buildAuthResponse({
    user: {
      id: result.user.id,
      role: result.user.role,
      createdAt: result.user.createdAt.toISOString()
    } satisfies AuthUserDto
  }, result.tokens);
}
