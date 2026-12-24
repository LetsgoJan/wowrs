import { describe, it, expect } from "vitest";
import { TILE_SIZE } from "./constants";
import { isBlocked, playerSpawnPoint, tileCenter } from "./map";
import { FRELYORD_MAP, TOWN_MAP } from "./maps";
import { NPC_TYPES } from "./npcs";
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

describe("the starting zone", () => {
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
