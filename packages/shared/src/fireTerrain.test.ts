import { describe, expect, it } from "vitest";
import { BLOCKING_TERRAINS, TOWN_MAP, type Terrain } from "./index";
import { NPC_TYPES } from "./npcs";
import { zoneAt } from "./zones";

const { width, height, terrain } = TOWN_MAP;
/** 1 in the Fire Lands, 2 in the Lava Lands. */
const zone = Uint8Array.from(terrain, (_, i) =>
  i % width > 900 ? 0 : 1 + ["Fire Lands", "Lava Lands"].indexOf(zoneAt("town", (i % width) * 10 + 5, Math.floor(i / width) * 10 + 5)?.name ?? ""),
);
const beside = (i: number) => [i % width > 0 ? i - 1 : i, i % width < width - 1 ? i + 1 : i, i - width, i + width].filter((j) => j >= 0 && j < width * height);

const FIRE = ["hotFloor", "superHotFloor", "lava", "activeVolcano", "inactiveVolcano", "cinderField", "sulfurGround", "basaltColumns", "lavaCrust", "obsidianField"] as const;
const GREEN = ["grass", "lightGrass", "darkGrass", "tallGrass", "flowerMeadow", "moss", "fernField", "forest", "birchWood", "pineWood", "ancientWood", "thornScrub"] as const;

/** The special places, with half their width and height: they keep the land that they had. */
const PLACES = [[165, 300, 33, 26], [245, 425, 32, 24], [590, 350, 29, 22], [60, 253, 36, 21], [715, 235, 28, 21], [690, 598, 37, 29], [525, 232, 33, 26], [365, 190, 33, 25], [425, 18, 22, 13]] as const;
const outsidePlaces = (i: number) => PLACES.every(([x, y, a, b]) => Math.hypot(((i % width) - x) / (a + 5), (Math.floor(i / width) - y) / (b + 5)) >= 1);

/** Where a tile of `a` lies next to a tile of another kind in `b`. */
function borders(a: readonly Terrain[], b: readonly Terrain[]): string[] {
  const found: string[] = [];
  for (let i = 0; i < width * (height - 1); i++) {
    if (!zone[i] || !outsidePlaces(i)) continue;
    for (const j of [i + 1, i + width]) {
      const [p, q] = [terrain[i], terrain[j]];
      if (p !== q && ((a.includes(p) && b.includes(q)) || (a.includes(q) && b.includes(p)))) found.push(`${p}|${q} at ${i % width}, ${Math.floor(i / width)}`);
    }
  }
  return found;
}

/** The sizes of the patches of a terrain that lie in the two zones, the biggest first. */
function patches(kind: Terrain): number[] {
  const seen = new Uint8Array(width * height);
  const sizes: number[] = [];
  for (let start = 0; start < width * height; start++) {
    if (seen[start] || !zone[start] || terrain[start] !== kind) continue;
    const tiles = [start];
    seen[start] = 1;
    for (let k = 0; k < tiles.length; k++) for (const j of beside(tiles[k])) if (!seen[j] && terrain[j] === kind) (seen[j] = 1), tiles.push(j);
    sizes.push(tiles.length);
  }
  return sizes.sort((a, b) => b - a);
}

describe("the land of the Fire Lands and the Lava Lands", () => {
  it("lies in a few big areas", () => {
    // Rivers of lava cut the areas in parts, so a few parts together are nearly all of it.
    for (const [kind, parts, least] of [["cinderField", 6, 30000], ["sulfurGround", 4, 13000], ["basaltColumns", 6, 9000], ["obsidianField", 6, 9000]] as const) {
      const sizes = patches(kind);
      const biggest = sizes.slice(0, parts).reduce((a, b) => a + b, 0);
      expect(biggest, kind).toBeGreaterThan(least);
      expect(biggest / sizes.reduce((a, b) => a + b, 0), kind).toBeGreaterThan(0.85);
    }
    // Obsidian belongs to the Lava Lands.
    const glass = Array.from(terrain, (t, i) => (t === "obsidianField" ? zone[i] : -1)).filter((z) => z >= 0);
    expect(glass.filter((z) => z === 2).length / glass.length).toBeGreaterThan(0.8);
  });

  // See "Order of landscapes" in docs/DESIGN.md.
  it("has no fire next to anything green, and no ash next to grass", () => {
    expect(borders(FIRE, GREEN)).toEqual([]);
    expect(borders(["ashGround"], ["grass", "lightGrass"])).toEqual([]);
  });

  it("has a crust along the lava, and no super hot floor next to cinders, sulfur or ash", () => {
    expect(borders(["lava"], ["hotFloor", "superHotFloor", "cinderField", "sulfurGround", "obsidianField", "ashGround"]).length).toBeLessThan(60);
    expect(borders(["superHotFloor"], ["cinderField", "sulfurGround", "ashGround"])).toEqual([]);
  });

  it("has the nest of the Dragon, a wide floor with a wall around it", () => {
    const dragons = TOWN_MAP.markers.filter((m) => m.type === "dragonSpawn");
    expect(dragons.map((m) => [m.tileX, m.tileY])).toEqual([[366, 486]]);
    const around = (radius: number, wanted: readonly Terrain[]) => {
      const kinds = Array.from({ length: 72 }, (_, k) => terrain[Math.round(486 + radius * Math.sin((k * Math.PI) / 36)) * width + Math.round(360 + radius * Math.cos((k * Math.PI) / 36))]);
      return kinds.filter((t) => wanted.includes(t)).length / kinds.length;
    };
    expect(around(12, ["hotFloor"])).toBe(1);
    expect(Math.max(...[33, 34, 35, 36, 37].map((r) => around(r, ["inactiveVolcano"])))).toBeGreaterThan(0.6);
  });

  it("leaves a way for a ball from the town to every creature, to most of them without burning floor", () => {
    const around = [-width - 1, -width, -width + 1, -1, 0, 1, width - 1, width, width + 1];
    /** The tiles that a ball from the town covers when it does not go over the floors in `not`. */
    const reach = (not: readonly Terrain[]) => {
      const fits = (i: number) =>
        i % width > 0 && i % width < width - 1 && i >= width && i < width * (height - 1) && around.every((d) => !BLOCKING_TERRAINS.has(terrain[i + d]) && !not.includes(terrain[i + d]));
      const seen = new Uint8Array(width * height);
      const covered = new Uint8Array(width * height);
      const todo = [640 * width + 1449];
      seen[todo[0]] = 1;
      while (todo.length > 0) {
        const i = todo.pop()!;
        for (const d of around) covered[i + d] = 1;
        for (const j of beside(i)) if (!seen[j] && fits(j)) (seen[j] = 1), todo.push(j);
      }
      return covered;
    };
    const creatures = TOWN_MAP.markers.filter((m) => zone[m.tileY * width + m.tileX] && NPC_TYPES.some((t) => t.spawnMarker === m.type));
    expect(creatures.length).toBeGreaterThanOrEqual(134);
    const all = reach([]);
    expect(creatures.filter((m) => !all[m.tileY * width + m.tileX]).map((m) => `${m.type} ${m.tileX}, ${m.tileY}`)).toEqual([]);
    const cool = reach(["superHotFloor"]);
    expect(creatures.filter((m) => cool[m.tileY * width + m.tileX]).length).toBeGreaterThan(100);
  });
});
