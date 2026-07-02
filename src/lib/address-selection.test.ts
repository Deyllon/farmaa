import { describe, expect, it } from "vitest";

import { pickPreferredAddressId } from "./address-selection";

describe("pickPreferredAddressId", () => {
  it("prefers the persisted address when it exists", () => {
    expect(
      pickPreferredAddressId(
        [
          { id: "a", hasCoordinates: false },
          { id: "b", hasCoordinates: true }
        ],
        "a"
      )
    ).toBe("a");
  });

  it("falls back to the first address with coordinates when there is no persisted choice", () => {
    expect(
      pickPreferredAddressId(
        [
          { id: "a", hasCoordinates: false },
          { id: "b", hasCoordinates: true },
          { id: "c", hasCoordinates: true }
        ],
        null
      )
    ).toBe("b");
  });
});
