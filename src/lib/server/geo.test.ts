import { afterEach, describe, expect, it, vi } from "vitest";

import { resolveAddressCoordinates } from "./geo";

describe("geo helpers", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("resolves coordinates from address search results", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => ({
        ok: true,
        json: async () => [{ lat: "-21.7600", lon: "-43.3500" }]
      })) as unknown as typeof fetch
    );

    const coordinates = await resolveAddressCoordinates({
      street: "Avenida Barão do Rio Branco",
      number: "1000",
      city: "Juiz de Fora",
      state: "MG",
      postalCode: "36010000"
    });

    expect(coordinates.latitude).toBeCloseTo(-21.76, 2);
    expect(coordinates.longitude).toBeCloseTo(-43.35, 2);
  });

  it("keeps explicit coordinates without querying geocoding", async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock as unknown as typeof fetch);

    const coordinates = await resolveAddressCoordinates({
      street: "Rua Teste",
      number: "10",
      city: "Juiz de Fora",
      state: "MG",
      postalCode: "36010000",
      latitude: -21.76,
      longitude: -43.35
    });

    expect(coordinates).toEqual({
      latitude: -21.76,
      longitude: -43.35
    });
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
