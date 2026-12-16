import { describe, it, expect } from "vitest";
import { HIGH_LAMP, LOW_LAMP, TURNED_LAMP, VILLAGE_PLACE } from "@wowrs/shared";
import { beamEnd } from "./questPlaces";

const direction = (to: { x: number; y: number }) => Math.atan2(to.y - HIGH_LAMP.y, to.x - HIGH_LAMP.x);

describe("the lights on the cape", () => {
  it("point out to sea, and at the village when the low lamp is turned", () => {
    expect(direction(beamEnd(LOW_LAMP))).toBeCloseTo(Math.PI / 2, 1); // south
    expect(Math.abs(direction(beamEnd(TURNED_LAMP)) - direction(VILLAGE_PLACE))).toBeLessThan(0.05);
  });
});
