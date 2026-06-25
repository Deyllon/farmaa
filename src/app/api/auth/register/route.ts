import { NextRequest } from "next/server";

import { buildAuthResponse, registerAccount, assertSameOrigin } from "@/lib/server/auth";

export const runtime = "nodejs";

export async function POST(request: NextRequest) {
  try {
    assertSameOrigin(request);

    const body = (await request.json()) as {
      name?: string;
      email?: string;
      phone?: string;
      password?: string;
      accountType?: "customer" | "pharmacy";
      pharmacyName?: string;
    };

    if (
      !body.email ||
      !body.phone ||
      !body.password ||
      (body.accountType !== "customer" && body.accountType !== "pharmacy")
    ) {
      return Response.json({ error: "Invalid credentials" }, { status: 400 });
    }

    const { user, tokens } = await registerAccount(
      {
        name: body.name,
        email: body.email,
        phone: body.phone,
        password: body.password,
        accountType: body.accountType,
        pharmacyName: body.pharmacyName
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
    return Response.json({ error: "Invalid credentials" }, { status: 400 });
  }
}
