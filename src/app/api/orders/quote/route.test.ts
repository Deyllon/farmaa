import { beforeEach, describe, expect, it, vi } from "vitest";

const { quoteOrderFromOfferMock, authorizeRequestMock } = vi.hoisted(() => ({
  quoteOrderFromOfferMock: vi.fn(),
  authorizeRequestMock: vi.fn()
}));

vi.mock("@/lib/server/orders", () => ({
  quoteOrderFromOffer: quoteOrderFromOfferMock
}));

vi.mock("@/lib/server/route-auth", () => ({
  authorizeRequest: authorizeRequestMock
}));

import { POST } from "./route";

describe("order quote route", () => {
  beforeEach(() => {
    quoteOrderFromOfferMock.mockReset();
    authorizeRequestMock.mockReset();
    authorizeRequestMock.mockResolvedValue({
      auth: {
        id: "customer-1",
        role: "CUSTOMER"
      }
    });
  });

  it("returns a quote for the current address", async () => {
    quoteOrderFromOfferMock.mockResolvedValue({
      distanceMeters: 5400,
      estimatedMinutes: 41
    });

    const response = await POST(
      new Request("http://localhost/api/orders/quote", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          items: [{ offerId: "offer-1", quantity: 2 }],
          deliveryAddressId: "address-1"
        })
      }) as unknown as Parameters<typeof POST>[0]
    );

    expect(response.status).toBe(200);
    expect(quoteOrderFromOfferMock).toHaveBeenCalledWith(
      {
        items: [{ offerId: "offer-1", quantity: 2 }],
        deliveryAddressId: "address-1"
      },
      "customer-1"
    );
  });

  it("rejects an invalid payload before quoting", async () => {
    const response = await POST(
      new Request("http://localhost/api/orders/quote", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          quantity: 2,
          deliveryAddressId: "address-1"
        })
      }) as unknown as Parameters<typeof POST>[0]
    );

    expect(response.status).toBe(400);
    expect(quoteOrderFromOfferMock).not.toHaveBeenCalled();
  });

  it("rejects a quote without a selected saved address", async () => {
    const response = await POST(
      new Request("http://localhost/api/orders/quote", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          items: [{ offerId: "offer-1", quantity: 2 }]
        })
      }) as unknown as Parameters<typeof POST>[0]
    );

    expect(response.status).toBe(400);
    expect(quoteOrderFromOfferMock).not.toHaveBeenCalled();
  });
});
