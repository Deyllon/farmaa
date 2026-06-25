import { describe, expect, it } from "vitest";

import { assertValidStock, availableQuantity } from "./offers";

describe("offer helpers", () => {
  it("computes available quantity", () => {
    expect(availableQuantity(10, 3)).toBe(7);
    expect(availableQuantity(2, 5)).toBe(0);
  });

  it("validates stock boundaries", () => {
    expect(() => assertValidStock(-1, 0)).toThrow(/Invalid stock/);
    expect(() => assertValidStock(1, 2)).toThrow(/Reserved quantity/);
    expect(() => assertValidStock(3, 2)).not.toThrow();
  });
});
