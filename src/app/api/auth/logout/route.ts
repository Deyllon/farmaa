import { NextRequest } from "next/server";

import { assertSameOrigin, buildLogoutResponse, revokeCurrentRefreshToken } from "@/lib/server/auth";

export const runtime = "nodejs";

export async function POST(request: NextRequest) {
  try {
    assertSameOrigin(request);
    await revokeCurrentRefreshToken(request);
    return buildLogoutResponse({ ok: true });
  } catch {
    return Response.json({ error: "Invalid request" }, { status: 400 });
  }
}
