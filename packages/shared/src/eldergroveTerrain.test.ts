import { describe, expect, it } from "vitest";
import { BLOCKING_TERRAINS, TOWN_MAP, terrainAt, type Terrain } from "./index";
import { NPC_TYPES } from "./npcs";
import { zoneAt } from "./zones";

const { width, height, terrain } = TOWN_MAP;
const zoneOf = (x: number, y: number) => zoneAt("town", x * 10 + 5, y * 10 + 5)?.name;
const inGrove = Uint8Array.from(terrain, (_, i) => (zoneOf(i % width, Math.floor(i / width)) === "Eldergrove" ? 1 : 0));
const beside = (i: number) => [i - 1, i + 1, i - width, i + width];

const SPECIAL = ["birchWood", "pineWood", "ancientWood", "charredWood"] as const;
const WOODS = ["forest", ...SPECIAL] as const;
const FLOORS = ["moss", "fernField", "ashGround"] as const;
const GREEN = ["grass", "lightGrass", "darkGrass"] as const;
const FIRE = ["hotFloor", "superHotFloor", "lava", "activeVolcano", "inactiveVolcano"] as const;
const BEACH = ["sand", "dune", "shingle"] as const;

/** The places in Eldergrove, with their radius: they keep the land that they had. */
const PLACES = [
  [560, 900, 20], [1040, 662, 20], [750, 985, 17], [455, 655, 24], [985, 835, 20], [700, 860, 26], [905, 700, 17], [955, 960, 24], [1262, 935, 24], [1290, 770, 30],
  [420, 1010, 20], [775, 745, 20], [1235, 1030, 24], [690, 600, 40],
] as const;
const outsidePlaces = (i: number) => PLACES.every(([x, y, r]) => Math.hypot((i % width) - x, Math.floor(i / width) - y) >= r + 1);

/** How often a tile of `a` lies next to a tile of another kind in `b`, and where. */
function borders(a: readonly Terrain[], b: readonly Terrain[], counts: (i: number) => boolean = () => true): string[] {
  const found: string[] = [];
  for (let i = 0; i < width * (height - 1); i++) {
    if (!inGrove[i] || !counts(i)) continue;
    for (const j of [i + 1, i + width]) {
      const [p, q] = [terrain[i], terrain[j]];
      if (p !== q && ((a.includes(p) && b.includes(q)) || (a.includes(q) && b.includes(p)))) found.push(`${p}|${q} at ${i % width}, ${Math.floor(i / width)}`);
    }
  }
  return found;
}

describe("the land of Eldergrove", () => {
  it("has every wood and every floor, and only the woods block", () => {
    const count = new Map<Terrain, number>();
    terrain.forEach((t, i) => inGrove[i] && count.set(t, (count.get(t) ?? 0) + 1));
    for (const kind of [...SPECIAL, ...FLOORS]) expect(count.get(kind) ?? 0, kind).toBeGreaterThan(8000);
    expect([...WOODS, ...FLOORS].filter((t) => BLOCKING_TERRAINS.has(t))).toEqual([...WOODS]);
  });

  // See "Order of landscapes" in docs/DESIGN.md.
  it("never has two special woods, or fire and green, next to each other", () => {
    expect(borders(SPECIAL, SPECIAL)).toEqual([]);
    expect(borders(FIRE, [...GREEN, "forest", "birchWood", "pineWood", "ancientWood", "moss", "fernField"], outsidePlaces)).toEqual([]);
  });

  it("has no wood on the beach, except on Castaway Island", () => {
    const island = (i: number) => i % width > 440 && i % width < 580 && i / width > 1110;
    expect(borders(WOODS, BEACH, (i) => !island(i))).toEqual([]);
  });

  it("has a strip of dark grass between the floors, the grass and the trees, but for a few tiles", () => {
    expect(borders(FLOORS, ["grass", "lightGrass"], outsidePlaces)).toEqual([]);
    expect(borders(["ashGround"], ["moss", "fernField", "birchWood", "pineWood", "ancientWood"], outsidePlaces).length).toBeLessThan(40);
    expect(borders(SPECIAL, ["grass", "lightGrass"], outsidePlaces).length).toBeLessThan(100);
  });

  it("has few loose scraps of the new kinds of land", () => {
    const kinds = new Set<Terrain>([...SPECIAL, ...FLOORS]);
    const seen = new Uint8Array(width * height);
    let scraps = 0;
    for (let start = 0; start < width * height; start++) {
      if (seen[start] || !inGrove[start] || !kinds.has(terrain[start])) continue;
      const tiles = [start];
      seen[start] = 1;
      for (let k = 0; k < tiles.length; k++) for (const j of beside(tiles[k])) if (!seen[j] && terrain[j] === terrain[start]) (seen[j] = 1), tiles.push(j);
      if (tiles.length < 100) scraps++;
    }
    expect(scraps).toBeLessThan(40);
  });

  it("keeps the grove of the ancient tree apart: no other light grass or grass of a trail is part of it", () => {
    const start = 870 * width + 842;
    expect(terrain[start]).toBe("lightGrass");
    const seen = new Set([start]);
    for (const i of seen) for (const j of beside(i)) if (terrain[j] === "lightGrass") seen.add(j);
    for (const i of seen) if (Math.hypot((i % width) - 842, Math.floor(i / width) - 824) > 62) expect([i % width, Math.floor(i / width)]).toBe("in the grove");
    expect(seen.size).toBeGreaterThan(3000);
  });

  it("leaves a way for a ball from the town to every creature", () => {
    const around = [-width - 1, -width, -width + 1, -1, 0, 1, width - 1, width, width + 1];
    const open = Uint8Array.from(terrain, (t) => (BLOCKING_TERRAINS.has(t) ? 0 : 1));
    const fits = (i: number) => i % width > 0 && i % width < width - 1 && around.every((d) => open[i + d] === 1);
    const reached = new Uint8Array(width * height);
    const covered = new Uint8Array(width * height);
    const todo = [640 * width + 1449];
    reached[todo[0]] = 1;
    while (todo.length > 0) {
      const i = todo.pop()!;
      for (const d of around) covered[i + d] = 1;
      for (const j of beside(i)) if (!reached[j] && fits(j)) (reached[j] = 1), todo.push(j);
    }
    const creatures = TOWN_MAP.markers.filter((m) => inGrove[m.tileY * width + m.tileX] && NPC_TYPES.some((t) => t.spawnMarker === m.type));
    expect(creatures.length).toBeGreaterThan(150);
    expect(creatures.filter((m) => !covered[m.tileY * width + m.tileX]).map((m) => `${m.type} ${m.tileX}, ${m.tileY}`)).toEqual([]);
    // They live on the new floors too.
    const floors = new Set(creatures.map((m) => terrainAt(TOWN_MAP, m.tileX, m.tileY)));
    for (const floor of FLOORS) expect(floors).toContain(floor);
  });
});
