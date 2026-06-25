import { describe, expect, it } from "vitest";

import { createProductSlug } from "./products";

describe("product helpers", () => {
  it("slugifies product names", () => {
    expect(createProductSlug("Dipirona 500mg")).toBe("dipirona-500mg");
    expect(createProductSlug("  Vitamina C + Zinco  ")).toBe("vitamina-c-zinco");
  });
});
