import { describe, expect, it } from "vitest";
import { ALDOUS_DOOR, MAPS, SUMMON_PLACE, VILLAGE_SPOTS, terrainAtPoint } from "@wowrs/shared";
import { FISHING_GEAR } from "./fishingGear";

const WATER = ["water", "shallowWater"];
const terrain = (x: number, y: number) => terrainAtPoint(MAPS.town, x, y)!;

describe("the gear of the fishing village", () => {
  it("lies on open ground, and only boats and buoys lie in the water", () => {
    for (const g of FISHING_GEAR) {
      // The ends of the long objects too.
      const reach = { boat: 32, netRack: 34, net: 30, fishRack: 27 }[g.type as string] ?? 0;
      const found = [-reach, 0, reach].map((d) => terrain(g.x + Math.cos(g.angle) * d, g.y + Math.sin(g.angle) * d));
      const wet = found.filter((t) => WATER.includes(t)).length;
      const name = `${g.type} at ${g.x}, ${g.y}: ${found}`;
      expect(wet, name).toBe(g.type === "buoy" || (g.type === "boat" && wet > 0) ? found.length : 0);
      for (const t of found) expect(["house", "door", "forest", "rock", "ship"], name).not.toContain(t);
    }
  });

  it("does not lie under the people of the village or the places of the quest", () => {
    for (const g of FISHING_GEAR) {
      for (const p of [...Object.values(VILLAGE_SPOTS), ALDOUS_DOOR, SUMMON_PLACE]) {
        expect(Math.hypot(g.x - p.x, g.y - p.y), `${g.type} at ${g.x}, ${g.y}`).toBeGreaterThan(30);
      }
    }
  });
});
