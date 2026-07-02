import { describe, expect, it } from "vitest";

import { formatCnpjInput, isValidCnpj } from "./brazil";

describe("brazil helpers", () => {
  it("formats cnpj while typing", () => {
    expect(formatCnpjInput("1")).toBe("1");
    expect(formatCnpjInput("1234")).toBe("12.34");
    expect(formatCnpjInput("12345678")).toBe("12.345.678");
    expect(formatCnpjInput("12345678000190")).toBe("12.345.678/0001-90");
  });

  it("validates real cnpj check digits", () => {
    expect(isValidCnpj("45.723.174/0001-10")).toBe(true);
    expect(isValidCnpj("12.345.678/0001-90")).toBe(false);
    expect(isValidCnpj("11.111.111/1111-11")).toBe(false);
  });
});
