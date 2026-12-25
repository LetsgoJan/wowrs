import { describe, expect, it } from "vitest";
import {
  ALTAR_DISTANCE,
  BLOCKING_TERRAINS,
  BULLET_RANGE,
  FRELYORD_BIOMES,
  FRELYORD_MAP,
  MEADOW_RADIUS,
  NPC_TYPES,
  biomeAt,
  terrainAt,
  zoneAt,
  TILE_SIZE,
  type MapMarker,
  type Terrain,
} from "./index";

const map = FRELYORD_MAP;
const SIZE = map.width;
const npcTypeOf = new Map(NPC_TYPES.map((t) => [t.spawnMarker as string, t]));
const npcMarkers = map.markers.filter((m) => npcTypeOf.has(m.type));
const levelOf = (m: MapMarker) => npcTypeOf.get(m.type)!.stats.level!;
const spawn = map.markers.find((m) => m.type === "playerSpawn")!;
const altar = (element: string) => map.markers.find((m) => m.type === `${element}Altar`)!;
const biomeOf = (m: { tileX: number; tileY: number }) => biomeAt(m.tileX + 0.5, m.tileY + 0.5);

/** Can a ball (2 tiles wide) stand with its center on the corner at the top left of this tile? */
function fits(x: number, y: number, blocked: (t: Terrain) => boolean = (t) => BLOCKING_TERRAINS.has(t)): boolean {
  for (const [dx, dy] of [[-1, -1], [0, -1], [-1, 0], [0, 0]]) {
    const tx = x + dx;
    const ty = y + dy;
    if (tx < 0 || ty < 0 || tx >= SIZE || ty >= SIZE || blocked(terrainAt(map, tx, ty)!)) return false;
  }
  return true;
}

/** The corners a ball can reach from the player spawn. */
const reach = (() => {
  const seen = new Uint8Array(SIZE * SIZE);
  const start = spawn.tileY * SIZE + spawn.tileX;
  seen[start] = 1;
  const queue = [start];
  while (queue.length) {
    const i = queue.pop()!;
    const x = i % SIZE;
    const y = (i - x) / SIZE;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = x + dx;
      const ny = y + dy;
      if (nx < 0 || ny < 0 || nx >= SIZE || ny >= SIZE) continue;
      const j = ny * SIZE + nx;
      if (seen[j] || !fits(nx, ny)) continue;
      seen[j] = 1;
      queue.push(j);
    }
  }
  return seen;
})();
/** Can a ball reach a marker (one of the corners of its tile)? */
const reachable = (m: { tileX: number; tileY: number }) =>
  [[0, 0], [1, 0], [0, 1], [1, 1]].some(([dx, dy]) => reach[(m.tileY + dy) * SIZE + m.tileX + dx] === 1);

describe("Frelyord", () => {
  it("is 800 x 800 tiles, with the player spawn in the meadow in the middle and the Wizard 4 tiles above it", () => {
    expect([map.width, map.height]).toEqual([800, 800]);
    expect(biomeOf(spawn).distance).toBeLessThan(MEADOW_RADIUS);
    expect(map.markers.filter((m) => m.type === "wizardSpawn")).toEqual([{ type: "wizardSpawn", tileX: spawn.tileX, tileY: spawn.tileY - 4 }]);
  });

  it("has one altar per element, deep inside the biome of its element", () => {
    FRELYORD_BIOMES.forEach((b, i) => {
      const altars = map.markers.filter((m) => m.type === `${b.element}Altar`);
      expect(altars.length).toBe(1);
      const where = biomeOf(altars[0]);
      expect([b.element, where.biome]).toEqual([b.element, i]);
      expect(where.distance).toBeGreaterThan(ALTAR_DISTANCE - 15);
    });
  });

  it("a ball can walk from the spawn to every altar", () => {
    for (const b of FRELYORD_BIOMES) expect([b.element, reachable(altar(b.element))]).toEqual([b.element, true]);
  });

  it("every biome is a zone, and the meadow is in none", () => {
    FRELYORD_BIOMES.forEach((b) => {
      const a = altar(b.element);
      expect(zoneAt("frelyord", (a.tileX + 0.5) * TILE_SIZE, (a.tileY + 0.5) * TILE_SIZE)?.name).toBe(b.zone);
    });
    expect(zoneAt("frelyord", (spawn.tileX + 0.5) * TILE_SIZE, (spawn.tileY + 0.5) * TILE_SIZE)).toBeNull();
  });

  it("puts every NPC where a ball can reach it, on a floor of its own that is at least 3 x 3 tiles, and none in the meadow", () => {
    for (const m of npcMarkers) {
      const floor = terrainAt(map, m.tileX, m.tileY)!;
      const around = [-1, 0, 1].flatMap((dy) => [-1, 0, 1].map((dx) => terrainAt(map, m.tileX + dx, m.tileY + dy)));
      expect([m, around.every((t) => t === floor), BLOCKING_TERRAINS.has(floor), reachable(m)]).toEqual([m, true, false, true]);
      expect(biomeOf(m).distance).toBeGreaterThan(MEADOW_RADIUS);
    }
  });

  it("gets harder on the way to the altar: in every biome the NPCs of each third are stronger on average than those of the third before", () => {
    FRELYORD_BIOMES.forEach((b, i) => {
      const thirds: number[][] = [[], [], []];
      for (const m of npcMarkers) {
        const where = biomeOf(m);
        if (where.biome !== i) continue;
        if (m.type === "giantSpawn") continue; // nobody can defeat him: his level says nothing about the way
        const depth = (where.distance - MEADOW_RADIUS) / (ALTAR_DISTANCE + 20 - MEADOW_RADIUS);
        thirds[Math.min(2, Math.floor(depth * 3))].push(levelOf(m));
      }
      const average = thirds.map((levels) => levels.reduce((a, l) => a + l, 0) / levels.length);
      expect([b.element, thirds.every((t) => t.length > 0), average[0] < average[1] && average[1] < average[2]]).toEqual([b.element, true, true]);
    });
  });

  it("in the Rimefrost puts the NPCs on snow, and Frost Wraiths also on the snowy ground of the passes", () => {
    for (const m of npcMarkers.filter((m) => FRELYORD_BIOMES[biomeOf(m).biome].element === "ice")) {
      const floors = m.type === "frostWraithSpawn" ? ["snow", "snowyGround"] : ["snow"];
      expect([m, floors.includes(terrainAt(map, m.tileX, m.tileY)!)]).toEqual([m, true]);
    }
  });

  it("has the Giant in Giant's Reach and the Baby Giant in the Rimefrost", () => {
    const zone = (type: string) => map.markers.filter((m) => m.type === type).map((m) => FRELYORD_BIOMES[biomeOf(m).biome].element);
    expect(zone("giantSpawn")).toEqual(["earth"]);
    expect(zone("babyGiantSpawn")).toEqual(["ice"]);
  });

  it("the Giant guards the only way to the earth altar", () => {
    const giant = map.markers.find((m) => m.type === "giantSpawn")!;
    const earth = altar("earth");
    // Without the tiles near the Giant (his aggro range), the altar cannot be reached.
    const near = (x: number, y: number) => Math.hypot(x - giant.tileX, y - giant.tileY) * TILE_SIZE < 200;
    const seen = new Uint8Array(SIZE * SIZE);
    const queue = [spawn.tileY * SIZE + spawn.tileX];
    seen[queue[0]] = 1;
    while (queue.length) {
      const i = queue.pop()!;
      const x = i % SIZE;
      const y = (i - x) / SIZE;
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const j = (y + dy) * SIZE + x + dx;
        if (seen[j] || !reach[j] || near(x + dx, y + dy)) continue;
        seen[j] = 1;
        queue.push(j);
      }
    }
    expect(seen[earth.tileY * SIZE + earth.tileX] || seen[(earth.tileY + 1) * SIZE + earth.tileX + 1]).toBe(0);
  });

  it("has fire spitters only on active volcanoes in the Cinderfields and the Ashen Peaks, out of reach of the meadow", () => {
    const spitters = map.markers.filter((m) => m.type === "fireSpitter");
    expect(spitters.length).toBeGreaterThan(20);
    // Their bullets do not reach the meadow.
    for (const m of spitters) expect(biomeOf(m).distance * TILE_SIZE).toBeGreaterThan((MEADOW_RADIUS + 2) * TILE_SIZE + BULLET_RANGE);
    for (const m of spitters) {
      expect([m, terrainAt(map, m.tileX, m.tileY), FRELYORD_BIOMES[biomeOf(m).biome].element]).toEqual([
        m,
        "activeVolcano",
        expect.stringMatching(/^(fire|lava)$/),
      ]);
    }
  });

  it("the Cinderfields burn: the way to the fire altar goes from patch to patch of floor that does not burn, never more than 50 tiles over burning floor", () => {
    // For every corner the shortest run over burning floor since the last safe one, with which it can be reached; a
    // corner is put back in the queue whenever that gets shorter (it can only get shorter, so this ends).
    const limit = 50;
    const burning = (x: number, y: number) =>
      [[-1, -1], [0, -1], [-1, 0], [0, 0]].some(([dx, dy]) => terrainAt(map, x + dx, y + dy) === "superHotFloor");
    const best = new Int32Array(SIZE * SIZE).fill(limit + 1);
    const queue = [spawn.tileY * SIZE + spawn.tileX];
    best[queue[0]] = 0;
    for (let k = 0; k < queue.length; k++) {
      const i = queue[k];
      const x = i % SIZE;
      const y = (i - x) / SIZE;
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const j = (y + dy) * SIZE + x + dx;
        if (!reach[j]) continue;
        const next = burning(x + dx, y + dy) ? best[i] + 1 : 0;
        if (next > limit || next >= best[j]) continue;
        best[j] = next;
        queue.push(j);
      }
    }
    const fire = altar("fire");
    expect(Math.min(best[fire.tileY * SIZE + fire.tileX], best[(fire.tileY + 1) * SIZE + fire.tileX + 1])).toBeLessThanOrEqual(limit);
    // And it does burn: most of the Cinderfields is burning floor.
    let burningTiles = 0;
    let tiles = 0;
    for (let y = 0; y < SIZE; y++) {
      for (let x = 0; x < SIZE; x++) {
        const where = biomeAt(x + 0.5, y + 0.5);
        if (FRELYORD_BIOMES[where.biome].element !== "fire" || where.distance < MEADOW_RADIUS + 20 || where.distance > ALTAR_DISTANCE) continue;
        const t = terrainAt(map, x, y)!;
        if (BLOCKING_TERRAINS.has(t)) continue;
        tiles++;
        if (t === "superHotFloor") burningTiles++;
      }
    }
    expect(burningTiles / tiles).toBeGreaterThan(0.75);
  });

  /** The corners a ball can reach from `from`, staying on those that are `open`. */
  function walk(from: number, open: (corner: number) => boolean): Uint8Array {
    const seen = new Uint8Array(SIZE * SIZE);
    seen[from] = 1;
    const queue = [from];
    while (queue.length) {
      const i = queue.pop()!;
      for (const j of [i + 1, i - 1, i + SIZE, i - SIZE]) {
        if (seen[j] || !reach[j] || !open(j)) continue;
        seen[j] = 1;
        queue.push(j);
      }
    }
    return seen;
  }
  const corner = (m: { tileX: number; tileY: number }) => m.tileY * SIZE + m.tileX;
  /** The corners that can be reached in these, split in groups that hang together. */
  function groups(corners: readonly number[]): Set<number>[] {
    const left = new Set(corners.filter((i) => reach[i]));
    const result: Set<number>[] = [];
    while (left.size) {
      const [first] = left;
      const seen = walk(first, (i) => left.has(i));
      const found = new Set([...left].filter((i) => seen[i]));
      for (const i of found) left.delete(i);
      result.push(found);
    }
    return result;
  }
  const cornersWhere = (test: (x: number, y: number) => boolean) => Array.from({ length: SIZE * SIZE }, (_, i) => i).filter((i) => test(i % SIZE, Math.floor(i / SIZE)));

  it("in the Shattered Isles each of the three ways leads from the meadow to the altar", () => {
    const halfway = cornersWhere((x, y) => {
      const at = biomeAt(x, y);
      return at.biome === 0 && at.distance >= 190 && at.distance < 193;
    });
    const ways = groups(halfway);
    expect(ways).toHaveLength(3);
    const closed = new Set(halfway);
    for (const way of ways) {
      const seen = walk(corner(spawn), (i) => !closed.has(i) || way.has(i));
      expect(seen[corner(altar("water"))]).toBe(1);
    }
  });

  it("in Giant's Reach every glade before the pass has a way on: no dead ends", () => {
    const earth = FRELYORD_BIOMES.findIndex((b) => b.element === "earth");
    const isGlade = new Set(
      cornersWhere((x, y) => {
        const at = biomeAt(x, y);
        return at.biome === earth && at.distance > MEADOW_RADIUS + 5 && at.distance < 225 && terrainAt(map, x, y) === "stone";
      }),
    );
    const glades = groups([...isGlade]).filter((g) => g.size > 20);
    expect(glades.length).toBeGreaterThanOrEqual(8);
    for (const glade of glades) {
      // Just outside the glade there are at least two separate ways.
      const [cx, cy] = [...glade].reduce(([x, y], i) => [x + (i % SIZE) / glade.size, y + Math.floor(i / SIZE) / glade.size], [0, 0]);
      const around = cornersWhere((x, y) => Math.abs(Math.hypot(x - cx, y - cy) - 11) < 1.5);
      expect([Math.round(cx), Math.round(cy), groups(around).length >= 2]).toEqual([Math.round(cx), Math.round(cy), true]);
    }
  });

  it("on the way to the water altar there are NPCs of every element", () => {
    const elements = new Set(
      npcMarkers.filter((m) => FRELYORD_BIOMES[biomeOf(m).biome].element === "water").map((m) => npcTypeOf.get(m.type)!.element),
    );
    expect([...elements].sort()).toEqual(["air", "earth", "fire", "ice", "lava", "nature", "water"]);
  });
});
