import { describe, expect, it } from "vitest";
import { BLOCKING_TERRAINS, TOWN_MAP, terrainAt, type Terrain } from "./index";
import { NPC_TYPES } from "./npcs";
import { zoneAt } from "./zones";

const { width, height, terrain } = TOWN_MAP;
/** The tiles with a terrain. */
const tilesOf = (kind: Terrain) => terrain.flatMap((t, i) => (t === kind ? [[i % width, Math.floor(i / width)] as const] : []));
const near = (x: number, y: number, reach: number, kinds: readonly Terrain[]) => {
  for (let dy = -reach; dy <= reach; dy++) for (let dx = -reach; dx <= reach; dx++) if (kinds.includes(terrainAt(TOWN_MAP, x + dx, y + dy)!)) return true;
  return false;
};

describe("the terrains of the Driftmoor Coast", () => {
  it("only the cliffs block", () => {
    expect((["dune", "shingle", "heath", "bog", "chalkCliff"] as const).map((t) => BLOCKING_TERRAINS.has(t))).toEqual([false, false, false, false, true]);
  });

  it("lie along the beach, not by the fishing village", () => {
    for (const [kind, least] of [["dune", 5000], ["shingle", 2000], ["chalkCliff", 400]] as const) {
      const tiles = tilesOf(kind);
      expect(tiles.length, kind).toBeGreaterThan(least);
      for (const [x, y] of tiles) {
        if (x < 1740 || Math.hypot(x - 1838, y - 972) < 40) expect([kind, x, y]).toBe("on the coast, away from the village");
      }
    }
    for (const [x, y] of tilesOf("chalkCliff")) if (!near(x, y, 14, ["sand", "shingle"])) expect([x, y]).toBe("a cliff above the beach");
  });

  it("the moor is heath with some bog, which stays away from the roads", () => {
    const bog = tilesOf("bog");
    expect(bog.length).toBeGreaterThan(500);
    expect(tilesOf("heath").length).toBeGreaterThan(4 * bog.length);
    for (const [x, y] of bog) if (near(x, y, 4, ["ground"])) expect([x, y]).toBe("bog away from the road");
  });

  it("leave a way for a ball from the coast road to every creature on the coast", () => {
    const open = Uint8Array.from(terrain, (t) => (BLOCKING_TERRAINS.has(t) ? 0 : 1));
    const around = [-width - 1, -width, -width + 1, -1, 0, 1, width - 1, width, width + 1];
    /** Is there room for a ball here, on the east side of the map? */
    const fits = (i: number) => i % width > 1300 && i % width < width - 1 && around.every((d) => open[i + d] === 1);
    const reached = new Uint8Array(width * height);
    const todo = [600 * width + 1760];
    reached[todo[0]] = 1;
    while (todo.length > 0) {
      const i = todo.pop()!;
      for (const j of [i - 1, i + 1, i - width, i + width]) if (!reached[j] && fits(j)) (reached[j] = 1), todo.push(j);
    }
    const creatures = TOWN_MAP.markers.filter((m) => zoneAt("town", m.tileX * 10 + 5, m.tileY * 10 + 5)?.name === "Driftmoor Coast" && NPC_TYPES.some((t) => t.spawnMarker === m.type));
    expect(creatures.length).toBeGreaterThan(30);
    for (const m of creatures) expect([m.type, m.tileX, m.tileY, reached[m.tileY * width + m.tileX]]).toEqual([m.type, m.tileX, m.tileY, 1]);
    // Some live on the new beaches.
    const floors = new Set(creatures.map((m) => terrainAt(TOWN_MAP, m.tileX, m.tileY)));
    expect(floors).toContain("shingle");
    expect(floors).toContain("dune");
  });
});
