import { describe, expect, it } from "vitest";

import { readJsonResponse, readResponseErrorMessage } from "./http";

describe("http helpers", () => {
  it("treats empty bodies as null instead of throwing", async () => {
    const response = new Response("", { status: 200 });
    await expect(readJsonResponse(response)).resolves.toBeNull();
  });

  it("extracts fallback messages from non-JSON responses", async () => {
    const response = new Response("", { status: 500 });
    await expect(readResponseErrorMessage(response, "Não foi possível concluir")).resolves.toBe(
      "Não foi possível concluir"
    );
  });
});
