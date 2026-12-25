import { describe, it, expect } from "vitest";
import { CAPE_LIGHTS, MAPS, TILE_SIZE, WESTERN_LIGHTS, terrainAt } from "@prymoris/shared";
import { beamEnd } from "./questPlaces";

describe("the leading lights", () => {
  it("shine from the high lamp over the low one, out over the water", () => {
    for (const lights of [WESTERN_LIGHTS, CAPE_LIGHTS]) {
      const { high, low } = lights;
      const end = beamEnd(lights);
      expect(Math.atan2(end.y - high.y, end.x - high.x)).toBeCloseTo(Math.atan2(low.y - high.y, low.x - high.x));
      expect(terrainAt(MAPS.town, Math.floor(end.x / TILE_SIZE), Math.floor(end.y / TILE_SIZE))).toBe("water");
    }
  });
});
