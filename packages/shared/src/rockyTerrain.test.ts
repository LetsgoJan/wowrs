import { describe, expect, it } from "vitest";
import { BLOCKING_TERRAINS, TOWN_MAP, type Terrain } from "./index";
import { ALDOUS_WALK, CAPE_LIGHTS, HOMECOMING_WALKS, PLUNDER_WALKS, WESTERN_LIGHTS } from "./fortyPaces";
import { TILE_SIZE } from "./constants";
import { NPC_TYPES } from "./npcs";
import { zoneAt } from "./zones";

const { width, height, terrain } = TOWN_MAP;
const own = Uint8Array.from(terrain, (_, i) => (i >= 880 * width && zoneAt("town", (i % width) * 10 + 5, Math.floor(i / width) * 10 + 5)?.name === "Rocky Shore" ? 1 : 0));
const beside = (i: number) => [i % width > 0 ? i - 1 : i, i % width < width - 1 ? i + 1 : i, i - width, i + width].filter((j) => j >= 0 && j < width * height);
/** The places that keep their old land (see PLACES in scripts/rockyTerrain.cjs): [middle x, y, radius]. */
const PLACES = [[1530, 985, 23], [1332, 1163, 34], [1568, 1070, 38], [1712, 1185, 22], [1687, 1193, 16]];
const inPlace = (i: number) => PLACES.some(([x, y, radius]) => Math.hypot((i % width) - x, Math.floor(i / width) - y) < radius);

const WOOD = ["forest", "birchWood", "pineWood"] as const;
const BEACH = ["sand", "shingle"] as const;

/** Where on the Rocky Shore, outside the places, a tile of `a` and a tile of `b` lie next to each other. */
function borders(a: readonly Terrain[], b: readonly Terrain[]): string[] {
  const found: string[] = [];
  for (let i = 880 * width; i < width * height; i++) {
    if (!own[i] || !a.includes(terrain[i]) || inPlace(i)) continue;
    for (const j of beside(i)) if (own[j] && b.includes(terrain[j])) found.push(`${terrain[i]}|${terrain[j]} at ${i % width}, ${Math.floor(i / width)}`);
  }
  return found;
}

describe("the land of the Rocky Shore", () => {
  // See "Order of landscapes" in docs/DESIGN.md.
  it("has stone or a beach at the sea, and never grass, heath or wood", () => {
    expect(borders(["water", "shallowWater"], ["grass", "lightGrass", "darkGrass", "heath", ...WOOD])).toEqual([]);
    expect(borders(BEACH, ["grass", "lightGrass", "darkGrass", ...WOOD])).toEqual([]);
  });

  it("has dark grass between a forest and pale grass, heath or stone", () => {
    expect(borders(["forest", "birchWood"], ["grass", "lightGrass", "heath"]).length).toBeLessThan(10);
    expect(borders(["heath", "stone"], ["grass", "lightGrass"])).toEqual([]);
  });

  it("has one big moor on the land", () => {
    const seen = new Uint8Array(width * height);
    const sizes: number[] = [];
    for (let start = 880 * width; start < width * height; start++) {
      if (!own[start] || seen[start] || terrain[start] !== "heath") continue;
      const tiles = [start];
      seen[start] = 1;
      for (let k = 0; k < tiles.length; k++) for (const j of beside(tiles[k])) if (own[j] && !seen[j] && terrain[j] === "heath") (seen[j] = 1), tiles.push(j);
      sizes.push(tiles.length);
    }
    expect(Math.max(...sizes)).toBeGreaterThan(5000);
    expect(sizes.length).toBeLessThan(12);
  });

  it("leaves the way of the ships deep: from both low lamps out to sea", () => {
    for (const { high, low } of [WESTERN_LIGHTS, CAPE_LIGHTS]) {
      const long = Math.hypot(low.x - high.x, low.y - high.y);
      const on = (far: number) => terrain[Math.floor((high.y + ((low.y - high.y) / long) * far) / TILE_SIZE) * width + Math.floor((high.x + ((low.x - high.x) / long) * far) / TILE_SIZE)];
      let start = long;
      while (on(start) !== "water") start += 5;
      expect(start - long).toBeLessThan(400);
      for (let far = start; far < start + 700; far += 5) expect(on(far), `${far} from the high lamp`).toBe("water");
    }
  });

  it("leaves the ways of the people in Forty Paces open", () => {
    const shut: string[] = [];
    for (const way of [...Object.values(ALDOUS_WALK), ...Object.values(HOMECOMING_WALKS), ...Object.values(PLUNDER_WALKS)]) {
      for (let k = 1; k < way.length; k++) {
        const [a, b] = [way[k - 1], way[k]];
        const steps = Math.ceil(Math.hypot(b.x - a.x, b.y - a.y) / 5);
        for (let s = 0; s <= steps; s++) {
          const i = Math.floor((a.y + ((b.y - a.y) * s) / steps) / TILE_SIZE) * width + Math.floor((a.x + ((b.x - a.x) * s) / steps) / TILE_SIZE);
          if (own[i] && (BLOCKING_TERRAINS.has(terrain[i]) || terrain[i] === "shallowWater")) shut.push(`${terrain[i]} at ${i % width}, ${Math.floor(i / width)}`);
        }
      }
    }
    expect(shut).toEqual([]);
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
    expect(creatures.length).toBe(38);
    expect(creatures.filter((m) => !covered[m.tileY * width + m.tileX]).map((m) => `${m.type} ${m.tileX}, ${m.tileY}`)).toEqual([]);
  });
});
