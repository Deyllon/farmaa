import { beforeEach, describe, expect, it, vi } from "vitest";

const { createUniqueProductSlug, prismaMock } = vi.hoisted(() => ({
  createUniqueProductSlug: vi.fn(),
  prismaMock: {
    pharmacy: {
      findFirst: vi.fn()
    },
    product: {
      create: vi.fn()
    },
    pharmacyOffer: {
      create: vi.fn()
    },
    $transaction: vi.fn()
  }
}));

vi.mock("@/lib/prisma", () => ({
  prisma: prismaMock
}));

vi.mock("@/lib/server/slug", () => ({
  createUniqueProductSlug
}));

import { createOwnCatalogItem } from "./catalog";

describe("catalog creation", () => {
  beforeEach(() => {
    vi.clearAllMocks();

    prismaMock.pharmacy.findFirst.mockResolvedValue({
      id: "pharmacy-1",
      status: "APPROVED"
    });

    prismaMock.$transaction.mockImplementation(async (callback) => {
      return callback({
        product: {
          create: prismaMock.product.create
        },
        pharmacyOffer: {
          create: prismaMock.pharmacyOffer.create
        }
      });
    });

    createUniqueProductSlug.mockResolvedValue("dipirona");
    prismaMock.product.create.mockResolvedValue({
      id: "product-1",
      name: "Dipirona",
      slug: "dipirona"
    });
    prismaMock.pharmacyOffer.create.mockResolvedValue({
      id: "offer-1",
      productId: "product-1",
      priceCents: 9000,
      stockQuantity: 12,
      reservedQuantity: 0,
      isAvailable: true
    });
  });

  it("creates a product and initial offer with the discounted price", async () => {
    const result = await createOwnCatalogItem("owner-1", {
      name: "Dipirona",
      category: "OTC_MEDICINE",
      basePriceCents: 10000,
      discountPercent: 10,
      stockQuantity: 12,
      isAvailable: true
    });

    expect(createUniqueProductSlug).toHaveBeenCalledWith("Dipirona");
    expect(prismaMock.product.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          name: "Dipirona",
          slug: "dipirona",
          status: "ACTIVE"
        })
      })
    );
    expect(prismaMock.pharmacyOffer.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          priceCents: 9000,
          stockQuantity: 12
        })
      })
    );
    expect(result.finalPriceCents).toBe(9000);
  });
});
