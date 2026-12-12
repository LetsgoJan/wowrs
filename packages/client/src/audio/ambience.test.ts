import { describe, it, expect } from "vitest";
import { TOWN_MAP, parseMap, playerSpawnPoint, tileCenter } from "@wowrs/shared";
import { AMBIENT_LAYERS, ambientLevels } from "./ambience";

/** A map of 120 by 120 tiles: sea on the left half, grass on the right half (a map needs a player spawn: in a corner). */
const COAST = parseMap(120, 120, ("w".repeat(60) + "g".repeat(60)).repeat(120).slice(0, -1) + "P");

describe("the ambient sound at a place", () => {
  it("is louder the nearer its terrain is", () => {
    expect(COAST.terrain[0]).toBe("water");
    const waves = [20, 60, 80, 115].map((x) => ambientLevels(COAST, tileCenter(x), tileCenter(60)).waves);
    expect(waves[0]).toBe(1);
    expect(waves[1]).toBeGreaterThan(waves[2]);
    expect(waves[2]).toBeGreaterThan(0);
    expect(waves[3]).toBe(0);
  });

  it("always has a little wind, and stays between 0 and 1, also at the edge of the map", () => {
    for (const [x, y] of [[0, 0], [119, 0], [60, 119]]) {
      const levels = ambientLevels(COAST, tileCenter(x), tileCenter(y));
      expect(levels.wind).toBeGreaterThan(0);
      for (const layer of AMBIENT_LAYERS) {
        expect(levels[layer]).toBeGreaterThanOrEqual(0);
        expect(levels[layer]).toBeLessThanOrEqual(1);
      }
    }
  });

  it("the middle of the town has leaves and birds, and no lava", () => {
    const spawn = playerSpawnPoint(TOWN_MAP);
    const levels = ambientLevels(TOWN_MAP, spawn.x, spawn.y);
    expect(levels.leaves).toBeGreaterThan(0.2);
    expect(levels.lava).toBe(0);
  });
});
