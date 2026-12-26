import { describe, expect, it } from "vitest";
import { BLOCKING_TERRAINS, TOWN_MAP, type Terrain } from "./index";
import { NPC_TYPES } from "./npcs";
import { zoneAt } from "./zones";

const { width, height, terrain } = TOWN_MAP;
const own = Uint8Array.from(terrain, (_, i) => (i < 760 * width && i % width > 660 && i % width < 1840 && zoneAt("town", (i % width) * 10 + 5, Math.floor(i / width) * 10 + 5)?.name === "Stonecrown" ? 1 : 0));
const beside = (i: number) => [i % width > 0 ? i - 1 : i, i % width < width - 1 ? i + 1 : i, i - width, i + width].filter((j) => j >= 0 && j < width * height);

const FIRE = ["hotFloor", "superHotFloor", "lava", "inactiveVolcano", "activeVolcano", "cinderField", "sulfurGround", "basaltColumns", "lavaCrust", "obsidianField"] as const;
const SNOW = ["snow", "snowyGround", "snowyMountain", "frozenLake", "snowyPineWood", "icefall"] as const;
const GREEN = ["grass", "lightGrass", "darkGrass", "forest", "birchWood", "pineWood", "ancientWood", "moss", "fernField", "mountainMeadow"] as const;

/** Where in Stonecrown a tile of `a` and a tile of `b` lie next to each other. */
function borders(a: readonly Terrain[], b: readonly Terrain[]): string[] {
  const found: string[] = [];
  for (let i = 0; i < width * height; i++) {
    if (!a.includes(terrain[i])) continue;
    for (const j of beside(i)) if ((own[i] || own[j]) && b.includes(terrain[j])) found.push(`${terrain[i]}|${terrain[j]} at ${i % width}, ${Math.floor(i / width)}`);
  }
  return found;
}

/** The sizes of the patches of a terrain that begin in Stonecrown, the biggest first. */
function patches(kind: Terrain): number[] {
  const seen = new Uint8Array(width * height);
  const sizes: number[] = [];
  for (let start = 0; start < width * height; start++) {
    if (!own[start] || seen[start] || terrain[start] !== kind) continue;
    const tiles = [start];
    seen[start] = 1;
    for (let k = 0; k < tiles.length; k++) for (const j of beside(tiles[k])) if (!seen[j] && terrain[j] === kind) (seen[j] = 1), tiles.push(j);
    sizes.push(tiles.length);
  }
  return sizes.sort((a, b) => b - a);
}

describe("the land of Stonecrown", () => {
  it("lies in a few big areas", () => {
    for (const [kind, parts, least] of [["screeSlope", 8, 50000], ["mountainMeadow", 8, 35000], ["layeredRock", 12, 25000]] as const) {
      const sizes = patches(kind);
      const biggest = sizes.slice(0, parts).reduce((a, b) => a + b, 0);
      expect(biggest, kind).toBeGreaterThan(least);
      expect(biggest / sizes.reduce((a, b) => a + b, 0), kind).toBeGreaterThan(0.75);
    }
  });

  // See "Order of landscapes" in docs/DESIGN.md.
  it("has nothing green next to fire or snow", () => {
    expect(borders(FIRE, GREEN)).toEqual([]);
    expect(borders(SNOW, GREEN)).toEqual([]);
  });

  it("has dark grass between the mountains and pale grass or a forest, and scree between a meadow and stone", () => {
    expect(borders(["screeSlope", "stone", "mountainMeadow"], ["grass", "lightGrass", "forest", "birchWood"]).length).toBeLessThan(30);
    // The stone roads and the edge of the pass may lie in a meadow.
    expect(borders(["mountainMeadow"], ["stone"]).length).toBeLessThan(200);
  });

  it("still has mountains, but more than half of it can be walked on", () => {
    const land = terrain.filter((_, i) => own[i]);
    const share = (test: (t: Terrain) => boolean) => land.filter(test).length / land.length;
    expect(share((t) => t === "rock" || t === "layeredRock")).toBeGreaterThan(0.3);
    expect(share((t) => !BLOCKING_TERRAINS.has(t))).toBeGreaterThan(0.5);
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
    const creatures = TOWN_MAP.markers.filter((m) => own[m.tileY * width + m.tileX] && NPC_TYPES.some((t) => t.spawnMarker === m.type));
    expect(creatures.length).toBeGreaterThanOrEqual(118);
    expect(creatures.filter((m) => !covered[m.tileY * width + m.tileX]).map((m) => `${m.type} ${m.tileX}, ${m.tileY}`)).toEqual([]);
  });
});
