import { beforeEach, describe, expect, it, vi } from "vitest";

const { createOrderFromOfferMock, authorizeRequestMock } = vi.hoisted(() => ({
  createOrderFromOfferMock: vi.fn(),
  authorizeRequestMock: vi.fn()
}));

vi.mock("@/lib/server/orders", () => ({
  createOrderFromOffer: createOrderFromOfferMock
}));

vi.mock("@/lib/server/route-auth", () => ({
  authorizeRequest: authorizeRequestMock
}));

import { POST } from "./route";

describe("orders route", () => {
  beforeEach(() => {
    createOrderFromOfferMock.mockReset();
    authorizeRequestMock.mockReset();
    authorizeRequestMock.mockResolvedValue({
      auth: {
        id: "customer-1",
        role: "CUSTOMER"
      }
    });
  });

  it("creates an order from the selected saved address", async () => {
    createOrderFromOfferMock.mockResolvedValue({
      id: "order-1",
      status: "AWAITING_PHARMACY",
      paymentStatus: "NOT_STARTED",
      totalCents: 384,
      distanceMeters: 5400,
      estimatedMinutes: 42,
      pharmacyName: "Sysmap",
      pharmacySlug: "sysmap",
      whatsappUrl: null,
      items: []
    });

    const response = await POST(
      new Request("http://localhost/api/orders", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          items: [{ offerId: "offer-1", quantity: 2 }],
          deliveryAddressId: "address-1",
          clientRequestId: "request-1"
        })
      }) as unknown as Parameters<typeof POST>[0]
    );

    expect(response.status).toBe(201);
    expect(createOrderFromOfferMock).toHaveBeenCalledWith(
      {
        items: [{ offerId: "offer-1", quantity: 2 }],
        deliveryAddressId: "address-1",
        clientRequestId: "request-1"
      },
      "customer-1"
    );
  });

  it("rejects an order without a selected saved address", async () => {
    const response = await POST(
      new Request("http://localhost/api/orders", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          items: [{ offerId: "offer-1", quantity: 2 }]
        })
      }) as unknown as Parameters<typeof POST>[0]
    );

    expect(response.status).toBe(400);
    expect(createOrderFromOfferMock).not.toHaveBeenCalled();
  });
});
