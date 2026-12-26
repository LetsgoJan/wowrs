import { describe, expect, it } from "vitest";
import { BLOCKING_TERRAINS, TOWN_MAP, terrainAt, type Terrain } from "./index";
import { NPC_TYPES } from "./npcs";
import { zoneAt } from "./zones";

const { width, height, terrain } = TOWN_MAP;
const inPlain = Uint8Array.from(terrain, (_, i) => (zoneAt("town", (i % width) * 10 + 5, Math.floor(i / width) * 10 + 5)?.name === "The Great Plain" ? 1 : 0));
const beside = (i: number) => [i % width > 0 ? i - 1 : i, i % width < width - 1 ? i + 1 : i, i - width, i + width].filter((j) => j >= 0 && j < width * height);

const WOODS = ["forest", "birchWood", "charredWood", "thornScrub"] as const;
const FIRE = ["hotFloor", "superHotFloor", "lava", "activeVolcano", "inactiveVolcano"] as const;
const GREEN = ["grass", "lightGrass", "darkGrass", "tallGrass", "flowerMeadow"] as const;

/** The places and islands of the plain, with their radius: they keep the land that they had. */
const PLACES = [[75, 560, 20], [205, 905, 22], [250, 800, 33], [100, 1010, 17], [60, 253, 21], [160, 1160, 48], [190, 1100, 24], [475, 1070, 38], [500, 1165, 45], [610, 780, 16]] as const;
const outsidePlaces = (i: number) => PLACES.every(([x, y, r]) => Math.hypot((i % width) - x, Math.floor(i / width) - y) >= r + 3);

/** Where a tile of `a` lies next to a tile of another kind in `b`. */
function borders(a: readonly Terrain[], b: readonly Terrain[]): string[] {
  const found: string[] = [];
  for (let i = 0; i < width * (height - 1); i++) {
    if (!inPlain[i] || !outsidePlaces(i)) continue;
    for (const j of [i + 1, i + width]) {
      const [p, q] = [terrain[i], terrain[j]];
      if (p !== q && ((a.includes(p) && b.includes(q)) || (a.includes(q) && b.includes(p)))) found.push(`${p}|${q} at ${i % width}, ${Math.floor(i / width)}`);
    }
  }
  return found;
}

/** The sizes of the patches of a terrain that lie in the plain, the biggest first. */
function patches(kind: Terrain): number[] {
  const seen = new Uint8Array(width * height);
  const sizes: number[] = [];
  for (let start = 0; start < width * height; start++) {
    if (seen[start] || !inPlain[start] || terrain[start] !== kind || !outsidePlaces(start)) continue;
    const tiles = [start];
    seen[start] = 1;
    for (let k = 0; k < tiles.length; k++) for (const j of beside(tiles[k])) if (!seen[j] && terrain[j] === kind) (seen[j] = 1), tiles.push(j);
    sizes.push(tiles.length);
  }
  return sizes.sort((a, b) => b - a);
}

describe("the land of the Great Plain", () => {
  it("lies in a few vast areas", () => {
    // A road cuts the tall grass and the flowers in parts, so a few parts together are nearly all of it.
    for (const [kind, parts, least] of [["drySteppe", 2, 40000], ["tallGrass", 4, 45000], ["lightGrass", 3, 15000], ["flowerMeadow", 3, 14000]] as const) {
      const sizes = patches(kind);
      const biggest = sizes.slice(0, parts).reduce((a, b) => a + b, 0);
      expect(biggest, kind).toBeGreaterThan(least);
      if (kind !== "lightGrass") expect(biggest / sizes.reduce((a, b) => a + b, 0), kind).toBeGreaterThan(0.9); // it lies along the coast too
    }
    expect(BLOCKING_TERRAINS.has("thornScrub")).toBe(true);
    for (const floor of ["drySteppe", "tallGrass", "flowerMeadow"] as const) expect(BLOCKING_TERRAINS.has(floor), floor).toBe(false);
  });

  // See "Order of landscapes" in docs/DESIGN.md.
  it("has no fire next to anything green, and no wood or dark grass on the beach", () => {
    expect(borders(FIRE, [...GREEN, "forest", "birchWood", "thornScrub"])).toEqual([]);
    expect(borders(["sand", "dune"], [...WOODS, "darkGrass"])).toEqual([]);
  });

  it("has dark grass between grass and wood, and grass around the tall grass and the flowers", () => {
    expect(borders(WOODS, ["grass", "lightGrass", "tallGrass", "flowerMeadow"])).toEqual([]);
    expect(borders(["darkGrass"], ["lightGrass", "tallGrass", "flowerMeadow"]).length).toBeLessThan(20);
  });

  it("leaves a way for a ball from the town to every creature", () => {
    const around = [-width - 1, -width, -width + 1, -1, 0, 1, width - 1, width, width + 1];
    const fits = (i: number) => i % width > 0 && i % width < width - 1 && i >= width && i < width * (height - 1) && around.every((d) => !BLOCKING_TERRAINS.has(terrain[i + d]));
    const seen = new Uint8Array(width * height);
    const covered = new Uint8Array(width * height);
    const todo = [640 * width + 1449];
    seen[todo[0]] = 1;
    while (todo.length > 0) {
      const i = todo.pop()!;
      for (const d of around) covered[i + d] = 1;
      for (const j of beside(i)) if (!seen[j] && fits(j)) (seen[j] = 1), todo.push(j);
    }
    const creatures = TOWN_MAP.markers.filter((m) => inPlain[m.tileY * width + m.tileX] && NPC_TYPES.some((t) => t.spawnMarker === m.type));
    expect(creatures.length).toBeGreaterThanOrEqual(41);
    expect(creatures.filter((m) => !covered[m.tileY * width + m.tileX]).map((m) => `${m.type} ${m.tileX}, ${m.tileY}`)).toEqual([]);
    const floors = new Set(creatures.map((m) => terrainAt(TOWN_MAP, m.tileX, m.tileY)));
    for (const floor of ["drySteppe", "tallGrass"] as const) expect(floors).toContain(floor);
  });
});
