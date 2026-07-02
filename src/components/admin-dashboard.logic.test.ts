import { describe, expect, it } from "vitest";

import { getAdminPreviewItems } from "./admin-dashboard.logic";

describe("admin dashboard logic", () => {
  it("limits preview items when collapsed", () => {
    expect(getAdminPreviewItems([1, 2, 3, 4], false)).toEqual([1, 2]);
  });

  it("returns all items when expanded", () => {
    expect(getAdminPreviewItems([1, 2, 3, 4], true)).toEqual([1, 2, 3, 4]);
  });
});
