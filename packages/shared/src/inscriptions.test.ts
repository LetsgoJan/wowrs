import { describe, expect, it } from "vitest";
import { BALL_RADIUS, TILE_SIZE } from "./constants";
import { INSCRIPTIONS, INSCRIPTION_RANGE, inscriptionNear } from "./inscriptions";
import { BLOCKING_TERRAINS, terrainAt } from "./map";
import { FRELYORD_MAP, TOWN_MAP } from "./maps";
import { mapScenery, sceneryShape } from "./scenery";

const stones = mapScenery(TOWN_MAP).filter((o) => o.type === "oldPlaque");

describe("the old stones with letters", () => {
  it("can be read from close by, and not from further away", () => {
    for (const { x, y, look } of stones) {
      expect(inscriptionNear(TOWN_MAP, x + INSCRIPTION_RANGE - 1, y)).toBe(INSCRIPTIONS[look]);
      expect(inscriptionNear(TOWN_MAP, x + INSCRIPTION_RANGE + 1, y)).toBeNull();
      expect(inscriptionNear(FRELYORD_MAP, x, y)).toBeNull();
    }
  });

  it("every text is on a stone, and only hints at who it is for", () => {
    expect(new Set(stones.map((o) => o.look))).toEqual(new Set(INSCRIPTIONS.keys()));
    expect(INSCRIPTIONS.flat().join(" ")).not.toMatch(/speedy|afator|ancient|tree/i);
  });

  it("the two overgrown statues stand by the stone, on open ground and with room to walk in front", () => {
    const [stone] = stones;
    const statues = mapScenery(TOWN_MAP).filter((o) => o.type === "statue" && (o.look === 5 || o.look === 6));
    expect(statues.map((o) => o.look).sort()).toEqual([5, 6]);
    for (const o of [...statues, stone]) {
      expect(Math.hypot(o.x - stone.x, o.y - stone.y)).toBeLessThan(80);
      expect(BLOCKING_TERRAINS.has(terrainAt(TOWN_MAP, Math.floor(o.x / TILE_SIZE), Math.floor(o.y / TILE_SIZE))!)).toBe(false);
      // Room for a ball between the stone and the statues.
      if (o !== stone) for (const a of sceneryShape(o)) for (const b of sceneryShape(stone)) expect(Math.hypot(a.x - b.x, a.y - b.y) - a.radius - b.radius).toBeGreaterThan(2 * BALL_RADIUS);
    }
  });
});
