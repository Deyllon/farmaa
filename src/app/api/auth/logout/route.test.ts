import { beforeEach, describe, expect, it, vi } from "vitest";

const { assertSameOriginMock, buildLogoutResponseMock, revokeCurrentRefreshTokenMock } = vi.hoisted(() => ({
  assertSameOriginMock: vi.fn(),
  buildLogoutResponseMock: vi.fn(),
  revokeCurrentRefreshTokenMock: vi.fn()
}));

vi.mock("@/lib/server/auth", () => ({
  assertSameOrigin: assertSameOriginMock,
  buildLogoutResponse: buildLogoutResponseMock,
  revokeCurrentRefreshToken: revokeCurrentRefreshTokenMock
}));

import { POST } from "./route";

describe("auth logout route", () => {
  beforeEach(() => {
    assertSameOriginMock.mockReset();
    buildLogoutResponseMock.mockReset();
    revokeCurrentRefreshTokenMock.mockReset();
    buildLogoutResponseMock.mockImplementation((payload) => Response.json(payload));
  });

  it("revokes the current refresh token and returns a logout response", async () => {
    const request = new Request("http://localhost/api/auth/logout", {
      method: "POST"
    }) as unknown as Parameters<typeof POST>[0];

    const response = await POST(request);

    expect(response.status).toBe(200);
    expect(assertSameOriginMock).toHaveBeenCalledWith(request);
    expect(revokeCurrentRefreshTokenMock).toHaveBeenCalledWith(request);
    expect(buildLogoutResponseMock).toHaveBeenCalledWith({ ok: true });
  });
});
