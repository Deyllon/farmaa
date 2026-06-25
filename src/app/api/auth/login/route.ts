import { NextRequest } from "next/server";

import { buildAuthResponse, assertSameOrigin, loginAccount } from "@/lib/server/auth";

export const runtime = "nodejs";

export async function POST(request: NextRequest) {
  try {
    assertSameOrigin(request);

    const body = (await request.json()) as {
      identifier?: string;
      password?: string;
    };

    if (!body.identifier || !body.password) {
      return Response.json({ error: "Invalid credentials" }, { status: 400 });
    }

    const { user, tokens } = await loginAccount(
      {
        identifier: body.identifier,
        password: body.password
      },
      request
    );

    return buildAuthResponse(
      {
        user: {
          id: user.id,
          role: user.role,
          createdAt: user.createdAt
        }
      },
      tokens
    );
  } catch {
    return Response.json({ error: "Invalid credentials" }, { status: 401 });
  }
}
