import { type NextRequest } from "next/server";
import { Prisma } from "@prisma/client";

import { bootstrapAdminAccount } from "@/lib/server/admin";
import { assertSameOrigin } from "@/lib/server/auth";
import { readServerEnv } from "@/lib/server/env";
import { normalizeEmail } from "@/lib/server/crypto";

export const runtime = "nodejs";

function readBootstrapToken(request: NextRequest): string | null {
  return request.headers.get("x-admin-bootstrap-token")?.trim() || null;
}

export async function POST(request: NextRequest) {
  try {
    assertSameOrigin(request);

    const configuredToken = readServerEnv().ADMIN_BOOTSTRAP_TOKEN;
    const requestToken = readBootstrapToken(request);
    if (!configuredToken) {
      return Response.json({ error: "Bootstrap token is not configured." }, { status: 500 });
    }

    if (!requestToken || requestToken !== configuredToken) {
      return Response.json({ error: "Forbidden" }, { status: 403 });
    }

    let body: {
      email?: string;
      name?: string;
      phone?: string;
      password?: string;
    } = {};

    try {
      body = (await request.json()) as typeof body;
    } catch {
      return Response.json({ error: "Envie os dados do admin em JSON." }, { status: 400 });
    }

    const email = body.email?.trim() || "";
    if (!email) {
      return Response.json({ error: "Informe um email." }, { status: 400 });
    }

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizeEmail(email))) {
      return Response.json({ error: "Informe um email válido." }, { status: 400 });
    }

    const result = await bootstrapAdminAccount({
      email,
      name: body.name?.trim(),
      phone: body.phone?.trim(),
      password: body.password
    });

    return Response.json({ mode: result.mode, user: result.user });
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      return Response.json({ error: "Já existe um cadastro com esses dados." }, { status: 400 });
    }

    const message = error instanceof Error ? error.message : "Unable to bootstrap admin";
    return Response.json({ error: message }, { status: 400 });
  }
}
