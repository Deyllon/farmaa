import { describe, expect, it } from "vitest";

import { distanceMetersBetween, estimateDeliveryMinutes } from "./geo";
import { toWhatsAppPhoneNumber } from "./orders";

describe("order helpers", () => {
  it("formats WhatsApp phone numbers", () => {
    expect(toWhatsAppPhoneNumber("(11) 99999-9999")).toBe("5511999999999");
    expect(toWhatsAppPhoneNumber("5511999999999")).toBe("5511999999999");
  });

  it("estimates delivery time from distance", () => {
    expect(distanceMetersBetween({ latitude: 0, longitude: 0 }, { latitude: 0, longitude: 0 })).toBe(0);
    expect(distanceMetersBetween({ latitude: 0, longitude: 0 }, { latitude: 1, longitude: 0 })).toBeGreaterThan(110000);
    expect(distanceMetersBetween({ latitude: 0, longitude: 0 }, { latitude: 1, longitude: 0 })).toBeLessThan(112500);
    expect(estimateDeliveryMinutes(0, 20)).toBe(21);
    expect(estimateDeliveryMinutes(1500, 20)).toBe(26);
  });
});
