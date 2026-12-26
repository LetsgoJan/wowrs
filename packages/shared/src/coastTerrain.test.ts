import { describe, expect, it } from "vitest";
import { BLOCKING_TERRAINS, TOWN_MAP, terrainAt, type Terrain } from "./index";
import { NPC_TYPES } from "./npcs";
import { zoneAt } from "./zones";

const { width, height, terrain } = TOWN_MAP;
/** The tiles with a terrain. */
const tilesOf = (kind: Terrain) => terrain.flatMap((t, i) => (t === kind ? [[i % width, Math.floor(i / width)] as const] : []));
/** Does the tile lie in the zone? */
const onCoast = (i: number) => i % width > 1400 && zoneAt("town", (i % width) * 10 + 5, Math.floor(i / width) * 10 + 5)?.name === "Driftmoor Coast";
const near = (x: number, y: number, reach: number, kinds: readonly Terrain[]) => {
  for (let dy = -reach; dy <= reach; dy++) for (let dx = -reach; dx <= reach; dx++) if (kinds.includes(terrainAt(TOWN_MAP, x + dx, y + dy)!)) return true;
  return false;
};

describe("the terrains of the Driftmoor Coast", () => {
  it("only the cliffs block", () => {
    expect((["dune", "shingle", "heath", "bog", "mudflat", "saltMarsh", "grainField", "chalkCliff"] as const).filter((t) => BLOCKING_TERRAINS.has(t))).toEqual(["chalkCliff"]);
  });

  it("lie along the beach, not by the fishing village", () => {
    for (const [kind, least] of [["dune", 5000], ["shingle", 2000], ["chalkCliff", 400]] as const) {
      const tiles = tilesOf(kind).filter(([x, y]) => x > 1400 && zoneAt("town", x * 10 + 5, y * 10 + 5)?.name !== "Rocky Shore"); // Eldergrove and the Rocky Shore have beaches too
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

  it("the mudflat lies by the sea, with the salt marsh behind it, away from the roads", () => {
    const mud = tilesOf("mudflat");
    const marsh = tilesOf("saltMarsh");
    expect(mud.length).toBeGreaterThan(1000);
    expect(marsh.length).toBeGreaterThan(2000);
    const meanX = (tiles: typeof mud) => tiles.reduce((sum, [x]) => sum + x, 0) / tiles.length;
    expect(meanX(marsh)).toBeLessThan(meanX(mud));
    expect(mud.some(([x, y]) => near(x, y, 1, ["shallowWater"]))).toBe(true);
    for (const [x, y] of [...mud, ...marsh]) if (near(x, y, 1, ["ground"])) expect([x, y]).toBe("away from the road");
  });

  it("grain grows by the windmill farm and the fishing village", () => {
    const grain = tilesOf("grainField");
    expect(grain.filter(([, y]) => y < 620).length).toBeGreaterThan(1000);
    expect(grain.filter(([, y]) => y > 1000).length).toBeGreaterThan(400);
  });

  // See "Order of landscapes" in docs/DESIGN.md.
  it("border on each other in the order of landscapes", () => {
    const beach = ["sand", "shingle", "dune", "chalkCliff", "mudflat"] as const;
    const grass = ["grass", "lightGrass", "darkGrass"] as const;
    const snow = ["snow", "snowyGround", "snowyMountain"] as const;
    const pairsOf = (a: readonly Terrain[], b: readonly Terrain[]) => a.flatMap((p) => b.map((q) => [p, q].sort().join("|")));
    const never = new Set([...pairsOf(["forest"], beach), ...pairsOf(grass, snow), ...pairsOf(["sand", "dune"], snow), ...pairsOf(["heath", "bog"], beach)]);
    // These may touch at a few tiles, where there is no room for the strip between them.
    const rarely = new Set([...pairsOf(["heath"], ["grass", "lightGrass"]), ...pairsOf(["darkGrass"], ["lightGrass", "dune", "shingle"]), ...pairsOf(["saltMarsh"], ["grass", "lightGrass"])]);
    const wrong: string[] = [];
    let rare = 0;
    for (let i = 0; i < width * (height - 1); i++) {
      if (!onCoast(i)) continue;
      for (const j of [i + 1, i + width]) {
        const pair = [terrain[i], terrain[j]].sort().join("|");
        if (never.has(pair)) wrong.push(`${pair} at ${i % width}, ${Math.floor(i / width)}`);
        else if (rarely.has(pair)) rare++;
      }
    }
    expect(wrong).toEqual([]);
    expect(rare).toBeLessThan(60);
  });

  it("have hardly any loose scraps of land", () => {
    const kinds = new Set<Terrain>(["grass", "lightGrass", "darkGrass", "forest", "heath", "dune", "saltMarsh"]);
    const seen = new Uint8Array(width * height);
    let scraps = 0;
    for (let start = 0; start < width * height; start++) {
      // The starting zone has loose trees in its clearing, and the places have their own details.
      const [x, y] = [start % width, Math.floor(start / width)];
      if (seen[start] || !kinds.has(terrain[start]) || !onCoast(start) || (x < 1662 && y > 780)) continue;
      const tiles = [start];
      seen[start] = 1;
      for (let k = 0; k < tiles.length; k++) for (const j of [tiles[k] - 1, tiles[k] + 1, tiles[k] - width, tiles[k] + width]) if (!seen[j] && terrain[j] === terrain[start]) (seen[j] = 1), tiles.push(j);
      if (tiles.length < 60) scraps++;
    }
    expect(scraps).toBeLessThan(60);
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
