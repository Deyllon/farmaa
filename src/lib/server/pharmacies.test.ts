import { beforeEach, describe, expect, it } from "vitest";

import { buildPharmacyPatch } from "./pharmacies";

describe("pharmacy patch builder", () => {
  beforeEach(() => {
    process.env.APP_ENCRYPTION_KEY = "base64:AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA=";
    process.env.PII_INDEX_KEY = "base64:BBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBB=";
  });

  it("encrypts pharmacy PII and normalizes numeric fields", () => {
    const patch = buildPharmacyPatch({
      publicName: "Farmácia Centro",
      cnpj: "12.345.678/0001-90",
      whatsappPhone: "(11) 99999-9999",
      deliveryRadiusMeters: 7000,
      averagePreparationMinutes: 25
    });

    expect(patch.publicName).toBe("Farmácia Centro");
    expect(patch.deliveryRadiusMeters).toBe(7000);
    expect(patch.averagePreparationMinutes).toBe(25);
    expect(patch.cnpjCiphertext).toBeInstanceOf(Uint8Array);
    expect(patch.cnpjBlindIndex).toHaveLength(64);
    expect(patch.whatsappPhoneCiphertext).toBeInstanceOf(Uint8Array);
    expect(patch.whatsappPhoneBlindIndex).toHaveLength(64);
  });

  it("clears optional PII when requested", () => {
    const patch = buildPharmacyPatch({
      cnpj: null,
      whatsappPhone: ""
    });

    expect(patch.cnpjCiphertext).toBeNull();
    expect(patch.cnpjBlindIndex).toBeNull();
    expect(patch.whatsappPhoneCiphertext).toBeNull();
    expect(patch.whatsappPhoneBlindIndex).toBeNull();
  });
});
