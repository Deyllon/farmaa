import { describe, expect, it } from "vitest";

import { brand } from "./brand";

describe("brand", () => {
  it("keeps the Farmaa identity from the reference image", () => {
    expect(brand.name).toBe("Farmaa");
    expect(brand.tagline).toBe("Cuidar de você é a nossa fórmula.");
    expect(brand.colors.blue).toMatch(/^#[0-9a-f]{6}$/i);
    expect(brand.colors.red).toMatch(/^#[0-9a-f]{6}$/i);
  });
});
