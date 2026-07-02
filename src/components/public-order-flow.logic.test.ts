import { describe, expect, it } from "vitest";

import { buildMobilePharmacyOptions, buildOrderAddressOptions, filterOffersByPharmacy } from "./public-order-flow.logic";
import type { PublicOfferDto } from "@/shared/api.types";

function offer(id: string, pharmacyId: string, productId = "p1"): PublicOfferDto {
  return {
    id,
    pharmacyId,
    productId,
    priceCents: 1000,
    stockQuantity: 10,
    reservedQuantity: 0,
    availableQuantity: 10,
    isAvailable: true,
    product: { name: "Produto", slug: "produto", category: "OTC_MEDICINE", status: "ACTIVE" },
    distanceMeters: 1200,
    estimatedMinutes: 18,
    pharmacy: { id: pharmacyId, publicName: `Farma ${pharmacyId}`, slug: pharmacyId, deliveryRadiusMeters: 5000, averagePreparationMinutes: 20 }
  };
}

describe("public order flow logic", () => {
  it("returns pharmacies that can fulfill all selected products", () => {
    const options = buildMobilePharmacyOptions(
      [
        { productId: "p1", productName: "Ibuprofeno", productSubtitle: "Marca A", quantity: 2 },
        { productId: "p2", productName: "Dipirona", productSubtitle: "Marca B", quantity: 1 }
      ],
      {
        p1: [
          {
            id: "o1",
            pharmacyId: "ph-1",
            productId: "p1",
            priceCents: 1000,
            stockQuantity: 10,
            reservedQuantity: 0,
            availableQuantity: 10,
            isAvailable: true,
            product: { name: "Ibuprofeno", slug: "ibuprofeno", category: "OTC_MEDICINE", status: "ACTIVE" },
            distanceMeters: 1200,
            estimatedMinutes: 18,
            pharmacy: { id: "ph-1", publicName: "Farma 1", slug: "farma-1", deliveryRadiusMeters: 5000, averagePreparationMinutes: 20 }
          },
          {
            id: "o2",
            pharmacyId: "ph-2",
            productId: "p1",
            priceCents: 900,
            stockQuantity: 10,
            reservedQuantity: 0,
            availableQuantity: 10,
            isAvailable: true,
            product: { name: "Ibuprofeno", slug: "ibuprofeno", category: "OTC_MEDICINE", status: "ACTIVE" },
            distanceMeters: 2200,
            estimatedMinutes: 25,
            pharmacy: { id: "ph-2", publicName: "Farma 2", slug: "farma-2", deliveryRadiusMeters: 5000, averagePreparationMinutes: 20 }
          }
        ],
        p2: [
          {
            id: "o3",
            pharmacyId: "ph-1",
            productId: "p2",
            priceCents: 800,
            stockQuantity: 10,
            reservedQuantity: 0,
            availableQuantity: 10,
            isAvailable: true,
            product: { name: "Dipirona", slug: "dipirona", category: "OTC_MEDICINE", status: "ACTIVE" },
            distanceMeters: 1200,
            estimatedMinutes: 18,
            pharmacy: { id: "ph-1", publicName: "Farma 1", slug: "farma-1", deliveryRadiusMeters: 5000, averagePreparationMinutes: 20 }
          }
        ]
      }
    );

    expect(options).toHaveLength(1);
    expect(options[0]).toMatchObject({
      pharmacyId: "ph-1",
      totalCents: 2800,
      distanceMeters: 1200,
      estimatedMinutes: 18
    });
  });

  it("filters pharmacies that do not have stock for all selected products", () => {
    const options = buildMobilePharmacyOptions(
      [{ productId: "p1", productName: "Ibuprofeno", productSubtitle: "Marca A", quantity: 4 }],
      {
        p1: [
          {
            id: "o1",
            pharmacyId: "ph-1",
            productId: "p1",
            priceCents: 1000,
            stockQuantity: 3,
            reservedQuantity: 0,
            availableQuantity: 3,
            isAvailable: true,
            product: { name: "Ibuprofeno", slug: "ibuprofeno", category: "OTC_MEDICINE", status: "ACTIVE" },
            distanceMeters: 1200,
            estimatedMinutes: 18,
            pharmacy: { id: "ph-1", publicName: "Farma 1", slug: "farma-1", deliveryRadiusMeters: 5000, averagePreparationMinutes: 20 }
          }
        ]
      }
    );

    expect(options).toEqual([]);
  });

  it("can lock mobile pharmacy options to the already selected pharmacy", () => {
    const options = buildMobilePharmacyOptions(
      [
        { productId: "p1", productName: "Ibuprofeno", productSubtitle: "Marca A", quantity: 1 },
        { productId: "p2", productName: "Dipirona", productSubtitle: "Marca B", quantity: 1 }
      ],
      {
        p1: [offer("o1", "ph-1", "p1"), offer("o2", "ph-2", "p1")],
        p2: [offer("o3", "ph-1", "p2"), offer("o4", "ph-2", "p2")]
      },
      "ph-1"
    );

    expect(options).toHaveLength(1);
    expect(options[0]?.pharmacyId).toBe("ph-1");
  });

  it("returns no mobile pharmacy option when the locked pharmacy cannot fulfill the new product", () => {
    const options = buildMobilePharmacyOptions(
      [
        { productId: "p1", productName: "Ibuprofeno", productSubtitle: "Marca A", quantity: 1 },
        { productId: "p2", productName: "Dipirona", productSubtitle: "Marca B", quantity: 1 }
      ],
      {
        p1: [offer("o1", "ph-1", "p1")],
        p2: [offer("o2", "ph-2", "p2")]
      },
      "ph-1"
    );

    expect(options).toEqual([]);
  });

  it("filters desktop offers to the pharmacy already in the cart", () => {
    expect(filterOffersByPharmacy([offer("o1", "ph-1"), offer("o2", "ph-2")], "ph-1").map((item) => item.id)).toEqual([
      "o1"
    ]);
  });

  it("keeps address choices capped while preserving the selected address", () => {
    const addresses = ["a1", "a2", "a3", "a4", "a5"].map((id) => ({ id }));

    expect(buildOrderAddressOptions(addresses, "a5").map((address) => address.id)).toEqual(["a5", "a1", "a2", "a3"]);
  });
});
