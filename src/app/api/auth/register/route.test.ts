import { beforeEach, describe, expect, it, vi } from "vitest";

const { registerAccountMock, buildAuthResponseMock, assertSameOriginMock } = vi.hoisted(() => ({
  registerAccountMock: vi.fn(),
  buildAuthResponseMock: vi.fn(),
  assertSameOriginMock: vi.fn()
}));

vi.mock("@/lib/server/auth", () => ({
  registerAccount: registerAccountMock,
  buildAuthResponse: buildAuthResponseMock,
  assertSameOrigin: assertSameOriginMock
}));

import { POST } from "./route";

describe("auth register route", () => {
  beforeEach(() => {
    registerAccountMock.mockReset();
    buildAuthResponseMock.mockReset();
    assertSameOriginMock.mockReset();
    buildAuthResponseMock.mockImplementation((payload) => Response.json(payload));
  });

  it("rejects pharmacy registration with invalid cnpj", async () => {
    const response = await POST(
      new Request("http://localhost/api/auth/register", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          email: "farmacia@example.com",
          password: "SenhaForte@123",
          accountType: "pharmacy",
          pharmacyName: "Farmacia Centro",
          pharmacyCnpj: "12.345.678/0001-90",
          pharmacyWhatsapp: "5511999999999",
          address: {
            postalCode: "01001000",
            street: "Praca da Se",
            city: "Sao Paulo",
            state: "SP"
          }
        })
      }) as unknown as Parameters<typeof POST>[0]
    );

    expect(response.status).toBe(400);
    expect(registerAccountMock).not.toHaveBeenCalled();
  });

  it("requires address for customer registration", async () => {
    const response = await POST(
      new Request("http://localhost/api/auth/register", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          name: "Cliente",
          email: "cliente@example.com",
          phoneDdd: "32",
          phoneNumber: "999999999",
          password: "SenhaForte@123",
          accountType: "customer"
        })
      }) as unknown as Parameters<typeof POST>[0]
    );

    expect(response.status).toBe(400);
    expect(registerAccountMock).not.toHaveBeenCalled();
  });

  it("registers a pharmacy using pharmacy whatsapp as the main phone", async () => {
    registerAccountMock.mockResolvedValue({
      user: {
        id: "user-1",
        role: "PHARMACY",
        createdAt: new Date("2026-01-01T00:00:00.000Z")
      },
      tokens: undefined
    });

    const response = await POST(
      new Request("http://localhost/api/auth/register", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          email: "farmacia@example.com",
          password: "SenhaForte@123",
          accountType: "pharmacy",
          pharmacyName: "Farmacia Centro",
          pharmacyCnpj: "45.723.174/0001-10",
          pharmacyWhatsapp: "5532999999999",
          address: {
            label: "Principal",
            postalCode: "36010000",
            street: "Rua Halfeld",
            number: "100",
            district: "Centro",
            city: "Juiz de Fora",
            state: "MG",
            latitude: null,
            longitude: null
          }
        })
      }) as unknown as Parameters<typeof POST>[0]
    );

    expect(response.status).toBe(200);
    expect(registerAccountMock).toHaveBeenCalledWith(
      expect.objectContaining({
        accountType: "pharmacy",
        name: undefined,
        phone: "5532999999999",
        pharmacyWhatsapp: "5532999999999"
      }),
      expect.anything()
    );
  });
});
