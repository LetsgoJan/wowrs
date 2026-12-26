import { describe, expect, it } from "vitest";
import { BLOCKING_TERRAINS, TOWN_MAP, type Terrain } from "./index";
import { NPC_TYPES } from "./npcs";
import { zoneAt } from "./zones";

const { width, height, terrain } = TOWN_MAP;
const inFrostpeak = Uint8Array.from(terrain, (_, i) => (i < 600 * width && i % width > 880 && zoneAt("town", (i % width) * 10 + 5, Math.floor(i / width) * 10 + 5)?.name === "Frostpeak" ? 1 : 0));
const beside = (i: number) => [i % width > 0 ? i - 1 : i, i % width < width - 1 ? i + 1 : i, i - width, i + width].filter((j) => j >= 0 && j < width * height);

const SNOW = ["snow", "snowyGround", "snowyMountain", "frozenLake", "snowyPineWood", "icefall"] as const;
const GREEN = [
  "grass", "lightGrass", "darkGrass", "tallGrass", "flowerMeadow", "moss", "fernField", "saltMarsh", "reedBed", "mountainMeadow",
  "forest", "birchWood", "pineWood", "ancientWood", "swampWood", "thornScrub",
] as const;

/** Where a tile of `a` lies next to a tile of `b`, on the whole map. */
function borders(a: readonly Terrain[], b: readonly Terrain[]): string[] {
  const found: string[] = [];
  for (let i = 0; i < width * height; i++) {
    if (!a.includes(terrain[i])) continue;
    for (const j of beside(i)) if (b.includes(terrain[j])) found.push(`${terrain[i]}|${terrain[j]} at ${i % width}, ${Math.floor(i / width)}`);
  }
  return found;
}

/** The sizes of the patches of a terrain, the biggest first. */
function patches(kind: Terrain): number[] {
  const seen = new Uint8Array(width * height);
  const sizes: number[] = [];
  for (let start = 0; start < width * height; start++) {
    if (seen[start] || terrain[start] !== kind) continue;
    const tiles = [start];
    seen[start] = 1;
    for (let k = 0; k < tiles.length; k++) for (const j of beside(tiles[k])) if (!seen[j] && terrain[j] === kind) (seen[j] = 1), tiles.push(j);
    sizes.push(tiles.length);
  }
  return sizes.sort((a, b) => b - a);
}

describe("the land of Frostpeak", () => {
  it("lies in a few big areas", () => {
    for (const [kind, parts, least] of [["tundra", 8, 20000], ["snowyPineWood", 10, 13000], ["icefall", 4, 5000]] as const) {
      const sizes = patches(kind);
      const biggest = sizes.slice(0, parts).reduce((a, b) => a + b, 0);
      expect(biggest, kind).toBeGreaterThan(least);
      expect(biggest / sizes.reduce((a, b) => a + b, 0), kind).toBeGreaterThan(0.7);
    }
  });

  // See "Order of landscapes" in docs/DESIGN.md.
  it("has no snow next to anything green, anywhere on the map", () => {
    expect(borders(SNOW, GREEN)).toEqual([]);
  });

  it("has snowy ground between tundra and drifts or ice, and dark grass between tundra and grass", () => {
    expect(borders(["tundra"], ["snow", "frozenLake"]).length).toBeLessThan(20);
    // Only the hot spring has grass in the tundra.
    const [x, y] = [1290, 232];
    const far = borders(["tundra"], ["grass", "lightGrass"]).filter((at) => {
      const [u, v] = at.split(" at ")[1].split(", ").map(Number);
      return Math.hypot(u - x, v - y) > 50;
    });
    expect(far.length).toBeLessThan(20);
  });

  it("is open: more than half of it can be walked on", () => {
    const own = terrain.filter((_, i) => inFrostpeak[i]);
    expect(own.filter((t) => !BLOCKING_TERRAINS.has(t)).length / own.length).toBeGreaterThan(0.55);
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
    const creatures = TOWN_MAP.markers.filter((m) => inFrostpeak[m.tileY * width + m.tileX] && NPC_TYPES.some((t) => t.spawnMarker === m.type));
    expect(creatures.length).toBeGreaterThanOrEqual(73);
    expect(creatures.filter((m) => !covered[m.tileY * width + m.tileX]).map((m) => `${m.type} ${m.tileX}, ${m.tileY}`)).toEqual([]);
  });
});
