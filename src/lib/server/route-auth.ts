import "server-only";

import { type UserRole } from "@prisma/client";
import { type NextRequest } from "next/server";

import { resolveAuthUser } from "@/lib/server/auth";
import type { AuthUser } from "@/lib/server/auth.types";

function unauthorizedResponse() {
  return Response.json({ error: "Unauthorized" }, { status: 401 });
}

function forbiddenResponse() {
  return Response.json({ error: "Forbidden" }, { status: 403 });
}

export async function authorizeRequest(
  request: NextRequest,
  allowedRoles?: UserRole[]
): Promise<{ auth: AuthUser } | Response> {
  const auth = await resolveAuthUser(request);
  if (!auth) {
    return unauthorizedResponse();
  }

  if (allowedRoles && !allowedRoles.includes(auth.role)) {
    return forbiddenResponse();
  }

  return { auth };
}
