import { describe, expect, it } from "vitest";

import { filterDrawerProducts, formatMoneyInputFromDigits, sanitizeStockQuantityInput } from "./pharmacy-dashboard.logic";

describe("pharmacy dashboard helpers", () => {
  it("formats base price input as cents while typing", () => {
    expect(formatMoneyInputFromDigits("4000")).toBe("40,00");
    expect(formatMoneyInputFromDigits("40")).toBe("0,40");
  });

  it("limits stock quantity to six digits", () => {
    expect(sanitizeStockQuantityInput("1234567")).toBe("123456");
    expect(sanitizeStockQuantityInput("99a8b7")).toBe("9987");
  });

  it("filters drawer products and caps the list at five items", () => {
    const products = [
      { id: "1", name: "Dipirona", slug: "dipirona", description: null, brand: null, category: "OTC_MEDICINE" },
      { id: "2", name: "Paracetamol", slug: "paracetamol", description: null, brand: "Neo", category: "OTC_MEDICINE" },
      { id: "3", name: "Vitamina C", slug: "vitamina-c", description: null, brand: null, category: "SUPPLEMENT" },
      { id: "4", name: "Shampoo", slug: "shampoo", description: null, brand: null, category: "PERSONAL_CARE" },
      { id: "5", name: "Sabonete", slug: "sabonete", description: null, brand: null, category: "PERSONAL_CARE" },
      { id: "6", name: "Fralda", slug: "fralda", description: null, brand: null, category: "BABY" }
    ];

    expect(filterDrawerProducts(products, "")).toHaveLength(5);
    expect(filterDrawerProducts(products, "vita")).toHaveLength(1);
    expect(filterDrawerProducts(products, "neo")[0]?.name).toBe("Paracetamol");
  });
});
