import { NextRequest } from "next/server";

import { buildAuthResponse, resolveAuthUserWithRefresh, assertSameOrigin } from "@/lib/server/auth";

export const runtime = "nodejs";

export async function POST(request: NextRequest) {
  try {
    assertSameOrigin(request);
    const result = await resolveAuthUserWithRefresh(request);

    if (!result) {
      return Response.json({ error: "Invalid credentials" }, { status: 401 });
    }

    return buildAuthResponse(
      {
        user: {
          id: result.user.id,
          role: result.user.role,
          createdAt: result.user.createdAt.toISOString()
        }
      },
      result.tokens
    );
  } catch {
    return Response.json({ error: "Invalid credentials" }, { status: 401 });
  }
}
