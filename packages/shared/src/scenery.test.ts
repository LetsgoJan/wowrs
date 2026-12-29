import { describe, expect, it } from "vitest";
import { BALL_RADIUS, TILE_SIZE } from "./constants";
import { BLOCKING_TERRAINS, tileCenter, type GameMap } from "./map";
import { FRELYORD_MAP, TOWN_MAP } from "./maps";
import type { Circle } from "./movement";
import { NPC_TYPES } from "./npcs";
import { SCENERY_TYPES, mapScenery, sceneryObstacles } from "./scenery";
import { FRELYORD_SCENERY, TOWN_SCENERY } from "./sceneryPlaces";
import { STARTING_ZONE_MAP } from "./startingZone";
import { BOARD_PLACES } from "./feats";
import { mapObstacles } from "./workObjects";

const own = new Set(sceneryObstacles(TOWN_MAP));
const solid = sceneryObstacles(TOWN_MAP);

/** Which corners of tiles a ball can reach from where players appear, around these obstacles. */
function reached(map: GameMap, obstacles: readonly Circle[]): Uint8Array {
  const { width, height } = map;
  const free = new Uint8Array(width * height);
  const open = map.terrain.map((t) => !BLOCKING_TERRAINS.has(t));
  for (let y = 1; y < height; y++) for (let x = 1; x < width; x++) if ([0, 1, width, width + 1].every((d) => open[y * width + x - d])) free[y * width + x] = 1;
  for (const o of obstacles) {
    const r = o.radius + BALL_RADIUS - 0.5;
    for (let y = Math.ceil((o.y - r) / TILE_SIZE); y * TILE_SIZE <= o.y + r; y++) {
      for (let x = Math.ceil((o.x - r) / TILE_SIZE); x * TILE_SIZE <= o.x + r; x++) {
        if (Math.hypot(x * TILE_SIZE - o.x, y * TILE_SIZE - o.y) < r) free[y * width + x] = 0;
      }
    }
  }
  const seen = new Uint8Array(width * height);
  const spawn = map.markers.find((m) => m.type === "playerSpawn")!;
  const line = [spawn.tileY * width + spawn.tileX];
  seen[line[0]] = 1;
  for (let k = 0; k < line.length; k++) for (const j of [line[k] - 1, line[k] + 1, line[k] - width, line[k] + width]) if (free[j] && !seen[j]) (seen[j] = 1), line.push(j);
  return seen;
}

describe("the scenery of the maps", () => {
  it("uses every type, and names every place once", () => {
    const places = [...TOWN_SCENERY, ...FRELYORD_SCENERY];
    expect(new Set(places.flatMap(([, , spots]) => spots.map(([type]) => type)))).toEqual(new Set(SCENERY_TYPES));
    expect(new Set(places.map(([name]) => name)).size).toBe(places.length);
  });

  it("is also there for new characters in the starting zone", () => {
    expect(mapScenery(STARTING_ZONE_MAP)).toBe(mapScenery(TOWN_MAP));
    expect(mapObstacles(STARTING_ZONE_MAP)).toEqual(expect.arrayContaining([solid[0]]));
  });

  it("does not block anything on Frelyord, where people fight around the altars", () => {
    expect(sceneryObstacles(FRELYORD_MAP)).toEqual([]);
  });

  it("does not stand where a creature or a person appears", () => {
    const wrong: string[] = [];
    for (const m of TOWN_MAP.markers) {
      const radius = NPC_TYPES.find((t) => t.spawnMarker === m.type)?.radius ?? BALL_RADIUS;
      const [x, y] = [tileCenter(m.tileX), tileCenter(m.tileY)];
      const near = Math.min(...solid.map((o) => Math.hypot(o.x - x, o.y - y) - o.radius - radius));
      if (near < 0) wrong.push(`${m.type} at ${m.tileX}, ${m.tileY}: ${Math.round(near)}`);
    }
    expect(wrong).toEqual([]);
  });

  it("leaves everything within reach that is within reach without it", () => {
    const width = TOWN_MAP.width;
    const without = reached(TOWN_MAP, mapObstacles(TOWN_MAP).filter((o) => !own.has(o)));
    const now = reached(TOWN_MAP, mapObstacles(TOWN_MAP));
    const near = (seen: Uint8Array, x: number, y: number) => {
      for (let b = -3; b <= 4; b++) for (let a = -3; a <= 4; a++) if (seen[(y + b) * width + x + a]) return true;
      return false;
    };
    const shut = TOWN_MAP.markers.filter((m) => near(without, m.tileX, m.tileY) && !near(now, m.tileX, m.tileY)).map((m) => `${m.type} at ${m.tileX}, ${m.tileY}`);
    expect(shut).toEqual([]);
    expect(TOWN_MAP.markers.filter((m) => near(now, m.tileX, m.tileY)).length).toBeGreaterThan(500);
    // Every place of the progression board can be found: a part of its circle is within reach.
    const share = ({ x, y, radius }: (typeof BOARD_PLACES)[number]) => {
      let all = 0;
      let free = 0;
      for (let b = Math.ceil(y - radius); b <= y + radius; b++) {
        for (let a = Math.ceil(x - radius); a <= x + radius; a++) {
          if (Math.hypot(a - x, b - y) > radius) continue;
          all++;
          if (now[b * width + a]) free++;
        }
      }
      return Math.round((100 * free) / all);
    };
    expect(BOARD_PLACES.map((p) => ({ name: p.name, share: share(p) })).filter((p) => p.share < 10)).toEqual([]);
  });
});
