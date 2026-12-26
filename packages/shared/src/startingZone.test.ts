import { describe, it, expect } from "vitest";
import { TILE_SIZE } from "./constants";
import { isBlocked, playerSpawnPoint, tileCenter } from "./map";
import { FRELYORD_MAP, TOWN_MAP } from "./maps";
import { NPC_TYPES, isBabyNpc } from "./npcs";
import { NEWCOMER_WIZARD_PLACE, ROAD_DEATH_TEXT, STARTING_ZONE, STARTING_ZONE_MAP, TRIAL_DEATH_TEXT, deathAdvice, mapForNewcomer, spawnPointFor } from "./startingZone";
import { zoneAt } from "./zones";

const START = spawnPointFor(TOWN_MAP, "trial");
const inZone = (x: number, y: number) => x >= STARTING_ZONE.left && x < STARTING_ZONE.right && y >= STARTING_ZONE.top && y < STARTING_ZONE.bottom;
const spawns = TOWN_MAP.markers.flatMap((m) => {
  const npc = NPC_TYPES.find((t) => t.spawnMarker === m.type);
  const at = { x: tileCenter(m.tileX), y: tileCenter(m.tileY) };
  return npc && inZone(at.x, at.y) ? [{ npc, ...at }] : [];
});

/** The tiles that can be walked to from the start without crossing the wall; fails when that leaves the zone on another side. */
function walkable(): Set<number> {
  const first = Math.floor(START.y / TILE_SIZE) * TOWN_MAP.width + Math.floor(START.x / TILE_SIZE);
  const seen = new Set([first]);
  const queue = [first];
  while (queue.length > 0) {
    const i = queue.pop()!;
    for (const n of [i - 1, i + 1, i - TOWN_MAP.width, i + TOWN_MAP.width]) {
      const [x, y] = [n % TOWN_MAP.width, Math.floor(n / TOWN_MAP.width)];
      if (seen.has(n) || isBlocked(TOWN_MAP, x, y) || y * TILE_SIZE >= STARTING_ZONE.bottom) continue;
      if (!inZone(x * TILE_SIZE, y * TILE_SIZE)) throw new Error(`a way out at tile (${x}, ${y})`);
      seen.add(n);
      queue.push(n);
    }
  }
  return seen;
}

/** The shortest way over the road from the start to the south gate of Driftmoor (tiles), or null when no road goes there. */
function roadToDriftmoor(): { x: number; y: number }[] | null {
  const { width, terrain } = TOWN_MAP;
  const [townX, townY] = [playerSpawnPoint(TOWN_MAP).x / TILE_SIZE, playerSpawnPoint(TOWN_MAP).y / TILE_SIZE];
  const first = Math.floor(START.y / TILE_SIZE) * width + Math.floor(START.x / TILE_SIZE);
  const from = new Map([[first, first]]);
  const queue = [first];
  for (const i of queue) {
    const [x, y] = [i % width, Math.floor(i / width)];
    if (terrain[i] === "gate") {
      if (Math.abs(x - townX) > 20 || y < townY) return null; // the first gate it comes to is another one
      const way = [];
      for (let j = i; j !== first; j = from.get(j)!) way.push({ x: j % width, y: Math.floor(j / width) });
      return way;
    }
    for (const n of [i - 1, i + 1, i - width, i + width]) {
      if (from.has(n) || (terrain[n] !== "ground" && terrain[n] !== "gate")) continue;
      from.set(n, i);
      queue.push(n);
    }
  }
  return null;
}

describe("the starting zone", () => {
  it("has a road to the south gate of Driftmoor, where only baby NPCs attack", () => {
    const way = roadToDriftmoor();
    expect(way).not.toBeNull();
    expect(way!.length).toBeLessThan(700); // no detour along the coast
    const strong = TOWN_MAP.markers.flatMap((m) => NPC_TYPES.filter((t) => t.spawnMarker === m.type && !isBabyNpc(t.name)).map((npc) => ({ npc, ...m })));
    const danger = strong.filter((m) => way!.some(({ x, y }) => Math.hypot(m.tileX - x, m.tileY - y) * TILE_SIZE <= m.npc.aggroRange));
    expect(danger.map((m) => [m.npc.name, m.tileX, m.tileY])).toEqual([]);
  });

  it("is closed by forest, but for the road where the wall is", () => {
    const tiles = walkable();
    expect(tiles.has(Math.floor(NEWCOMER_WIZARD_PLACE.y / TILE_SIZE) * TOWN_MAP.width + Math.floor(NEWCOMER_WIZARD_PLACE.x / TILE_SIZE))).toBe(true);
    const names = new Set([...tiles].map((i) => zoneAt("town", tileCenter(i % TOWN_MAP.width), tileCenter(Math.floor(i / TOWN_MAP.width)))?.name));
    expect([...names]).toEqual(["Driftmoor Coast"]);
  });

  it("has 15 baby NPCs, that leave a new character alone at its start and with the Wizard", () => {
    const count = (name: string) => spawns.filter((s) => s.npc.name === name).length;
    expect([spawns.length, count("Baby Goblin"), count("Baby Mosquito"), count("Baby Crow")]).toEqual([15, 6, 5, 4]);
    for (const s of spawns) for (const at of [START, NEWCOMER_WIZARD_PLACE]) expect(Math.hypot(s.x - at.x, s.y - at.y)).toBeGreaterThan(s.npc.aggroRange + 20);
  });

  it("has its wall only for who did not defeat the Wizard, and is only where first steps begin", () => {
    expect(mapForNewcomer(TOWN_MAP, "trial")).toBe(STARTING_ZONE_MAP);
    expect(mapForNewcomer(TOWN_MAP, "road")).toBe(TOWN_MAP);
    expect(mapForNewcomer(FRELYORD_MAP, "trial")).toBe(FRELYORD_MAP);
    expect(spawnPointFor(TOWN_MAP, undefined)).toEqual(playerSpawnPoint(TOWN_MAP));
    expect(spawnPointFor(FRELYORD_MAP, "road")).toEqual(playerSpawnPoint(FRELYORD_MAP));
  });
});

describe("the advice for who died", () => {
  it("is about the Wizard in his battle, about the road until the talk in Driftmoor, and then nothing", () => {
    expect(deathAdvice("trial", true)).toBe(TRIAL_DEATH_TEXT);
    expect(deathAdvice("trial", false)).toBeNull();
    expect(deathAdvice("road", false)).toBe(ROAD_DEATH_TEXT);
    expect(deathAdvice(undefined, false)).toBeNull();
  });
});
