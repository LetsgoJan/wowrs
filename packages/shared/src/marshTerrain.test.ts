import { describe, expect, it } from "vitest";
import { BLOCKING_TERRAINS, TOWN_MAP, type Terrain } from "./index";
import { NPC_TYPES } from "./npcs";
import { zoneAt } from "./zones";

const { width, height, terrain } = TOWN_MAP;
const inMarsh = Uint8Array.from(terrain, (_, i) => (zoneAt("town", (i % width) * 10 + 5, Math.floor(i / width) * 10 + 5)?.name === "Delta Marsh" ? 1 : 0));
const beside = (i: number) => [i - 1, i + 1, i - width, i + width];
const at = (i: number) => `${i % width}, ${Math.floor(i / width)}`;

/** The places in the marsh, with their radius: they keep the land that they had. So does the islet in the corner. */
const PLACES = [[985, 1085, 31], [905, 1145, 24], [1165, 1120, 27], [1075, 1195, 29], [1240, 1235, 28]] as const;
const outsidePlaces = (i: number) => PLACES.every(([x, y, r]) => Math.hypot((i % width) - x, Math.floor(i / width) - y) >= r + 3);

/** Where a tile of `a` lies next to a tile of another kind in `b`. */
function borders(a: readonly Terrain[], b: readonly Terrain[]): string[] {
  const found: string[] = [];
  for (let i = 0; i < width * (height - 1); i++) {
    if (!inMarsh[i] || !outsidePlaces(i)) continue;
    for (const j of [i + 1, i + width]) {
      const [p, q] = [terrain[i], terrain[j]];
      if (p !== q && ((a.includes(p) && b.includes(q)) || (a.includes(q) && b.includes(p)))) found.push(`${p}|${q} at ${at(i)}`);
    }
  }
  return found;
}

const open = Uint8Array.from(terrain, (t) => (BLOCKING_TERRAINS.has(t) ? 0 : 1));
const around = [-width - 1, -width, -width + 1, -1, 0, 1, width - 1, width, width + 1];
/** Where the middle of a ball can come from this tile, over the tiles that count. */
function reachedFrom(start: number, counts: (i: number) => boolean = () => true): Uint8Array {
  const fits = (i: number) => i % width > 0 && i % width < width - 1 && counts(i) && around.every((d) => open[i + d] === 1);
  const reached = new Uint8Array(width * height);
  const todo = [start];
  if (fits(start)) reached[start] = 1;
  else todo.pop();
  while (todo.length > 0) for (const j of beside(todo.pop()!)) if (!reached[j] && fits(j)) (reached[j] = 1), todo.push(j);
  return reached;
}

describe("the land of the Delta Marsh", () => {
  it("has the terrains of the marsh, and only the swamp wood of them blocks", () => {
    const count = new Map<Terrain, number>();
    terrain.forEach((t, i) => inMarsh[i] && count.set(t, (count.get(t) ?? 0) + 1));
    const kinds = ["swampWood", "reedBed", "duckweed", "bog", "mudflat", "saltMarsh", "moss"] as const;
    for (const kind of kinds) expect(count.get(kind) ?? 0, kind).toBeGreaterThan(1500);
    expect(kinds.filter((t) => BLOCKING_TERRAINS.has(t))).toEqual(["swampWood"]);
  });

  // See "Order of landscapes" in docs/DESIGN.md.
  it("has no wood at the water or on the beach, but for a few tiles", () => {
    expect(borders(["forest", "swampWood"], ["water", "shallowWater", "sand", "mudflat", "saltMarsh"]).length).toBeLessThan(10);
  });

  it("has dark grass between the swamp and the land of Eldergrove", () => {
    expect(borders(["swampWood", "bog"], ["moss", "fernField", "forest", "grass", "lightGrass"])).toEqual([]);
    expect(borders(["sand"], ["darkGrass", "grass", "lightGrass"])).toEqual([]);
  });

  it("has few loose scraps", () => {
    const kinds = new Set<Terrain>(["swampWood", "reedBed", "duckweed", "bog", "mudflat", "saltMarsh", "moss", "shallowWater", "water"]);
    const seen = new Uint8Array(width * height);
    let scraps = 0;
    for (let start = 0; start < width * height; start++) {
      if (seen[start] || !inMarsh[start] || !outsidePlaces(start) || !kinds.has(terrain[start])) continue;
      const tiles = [start];
      seen[start] = 1;
      for (let k = 0; k < tiles.length; k++) for (const j of beside(tiles[k])) if (j >= 0 && j < width * height && !seen[j] && terrain[j] === terrain[start]) (seen[j] = 1), tiles.push(j);
      if (tiles.length < 100) scraps++;
    }
    expect(scraps).toBeLessThan(40);
  });

  it("leaves a way for a ball from the town to every creature", () => {
    const reached = reachedFrom(640 * width + 1449);
    const creatures = TOWN_MAP.markers.filter((m) => inMarsh[m.tileY * width + m.tileX] && NPC_TYPES.some((t) => t.spawnMarker === m.type));
    expect(creatures.length).toBeGreaterThanOrEqual(70);
    const lost = creatures.filter((m) => around.every((d) => !reached[m.tileY * width + m.tileX + d]));
    expect(lost.map((m) => `${m.type} ${m.tileX}, ${m.tileY}`)).toEqual([]);
  });

  it("has a way from the west to the east through the marsh itself, that the Kraken does not guard", () => {
    const kraken = NPC_TYPES.find((t) => t.name === "Kraken")!;
    const homes = TOWN_MAP.markers.filter((m) => m.type === kraken.spawnMarker);
    expect(homes.length).toBeGreaterThan(0);
    const safe = (i: number) => inMarsh[i] === 1 && homes.every((m) => Math.hypot((i % width) - m.tileX, Math.floor(i / width) - m.tileY) * 10 > kraken.aggroRange);
    const reached = reachedFrom(1150 * width + 790, safe);
    expect(reached[1150 * width + 790]).toBe(1);
    // Between the arms of the river, and on both banks of the last one.
    for (const [x, y] of [[880, 1185], [1000, 1190], [1085, 1150], [1160, 1185], [1235, 1130]]) {
      const near = Array.from({ length: 121 }, (_, k) => (y + Math.floor(k / 11) - 5) * width + x + (k % 11) - 5);
      expect(near.some((i) => reached[i]), `${x}, ${y}`).toBe(true);
    }
  });
});
