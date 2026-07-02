import { describe, expect, it } from "vitest";

import { shouldRenderAdminHome, shouldRenderPharmacyHome } from "./home-experience.logic";

describe("home experience visibility gate", () => {
  it("keeps the pharmacy home hidden while auth is still loading", () => {
    expect(shouldRenderPharmacyHome(false, null)).toBe(false);
  });

  it("hides the pharmacy home for non pharmacy users", () => {
    expect(shouldRenderPharmacyHome(true, "CUSTOMER")).toBe(false);
  });

  it("shows the pharmacy home only for pharmacy accounts", () => {
    expect(shouldRenderPharmacyHome(true, "PHARMACY")).toBe(true);
  });

  it("shows the admin home only for admin accounts", () => {
    expect(shouldRenderAdminHome(true, "ADMIN")).toBe(true);
    expect(shouldRenderAdminHome(true, "CUSTOMER")).toBe(false);
  });
});
