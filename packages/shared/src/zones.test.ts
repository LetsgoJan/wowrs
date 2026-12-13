import { describe, it, expect } from "vitest";
import { isBlocked, terrainAt, tileCenter } from "./map";
import { MAPS, TOWN_MAP } from "./maps";
import { NPC_TYPES } from "./npcs";
import { ZONES, zoneAt } from "./zones";

/** The tiles a player can walk to from the player spawn of the town, without stepping on `closed` tiles. */
function reachable(closed: (x: number, y: number) => boolean = () => false): Uint8Array {
  const { width, height } = TOWN_MAP;
  const seen = new Uint8Array(width * height);
  const spawn = TOWN_MAP.markers.find((m) => m.type === "playerSpawn")!;
  const queue = [[spawn.tileX, spawn.tileY]];
  seen[spawn.tileY * width + spawn.tileX] = 1;
  while (queue.length > 0) {
    const [x, y] = queue.pop()!;
    for (const [nx, ny] of [[x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]]) {
      if (nx < 0 || ny < 0 || nx >= width || ny >= height || seen[ny * width + nx] || isBlocked(TOWN_MAP, nx, ny) || closed(nx, ny)) continue;
      seen[ny * width + nx] = 1;
      queue.push([nx, ny]);
    }
  }
  return seen;
}

describe("zones", () => {
  it("lie on their map and do not overlap", () => {
    ZONES.forEach((z, i) => {
      expect(z.x1).toBeLessThanOrEqual(MAPS[z.mapId].width);
      expect(z.y1).toBeLessThanOrEqual(MAPS[z.mapId].height);
      for (const o of ZONES.slice(i + 1)) {
        expect(z.mapId !== o.mapId || z.x1 <= o.x0 || o.x1 <= z.x0 || z.y1 <= o.y0 || o.y1 <= z.y0).toBe(true);
      }
    });
  });

  it("the Driftmoor Coast is south of the town, only on that map", () => {
    expect(zoneAt("town", tileCenter(276), tileCenter(600))?.name).toBe("Driftmoor Coast");
    expect(zoneAt("town", tileCenter(276), tileCenter(287))).toBeNull(); // the town square
    expect(zoneAt("frelyord", tileCenter(276), tileCenter(600))).toBeNull();
  });
});

describe("the Driftmoor Coast", () => {
  const reach = reachable();
  const canReach = (x: number, y: number) => reach[y * TOWN_MAP.width + x] === 1;
  const spawns = TOWN_MAP.markers.filter((m) => m.tileY >= 432);

  it("can be walked from the town to the cape, the village, the cove, the stone circle, the island, the west end and the beach", () => {
    for (const [x, y] of [[218, 790], [366, 570], [86, 746], [98, 560], [334, 756], [36, 748], [400, 430], [276, 440]]) {
      expect([x, y, canReach(x, y)]).toEqual([x, y, true]);
    }
  });

  it("has only one way into the hidden cove", () => {
    const closed = reachable((x, y) => Math.hypot(x - 68, y - 743) < 6);
    expect(closed[748 * TOWN_MAP.width + 36]).toBe(1); // the road goes on
    expect(closed[746 * TOWN_MAP.width + 86]).toBe(0);
  });

  it("has only NPCs, each where players can reach it: weak ones near the town, stronger ones to the west and on the far beaches", () => {
    expect(spawns.length).toBe(56);
    for (const m of spawns) {
      const type = NPC_TYPES.find((t) => t.spawnMarker === m.type)!;
      expect(canReach(m.tileX, m.tileY)).toBe(true);
      if (type.name.startsWith("Baby ")) expect([m.tileX > 250, m.tileY < 640]).toEqual([true, true]);
      else expect(m.tileX < 255 || m.tileY > 655).toBe(true);
    }
  });

  it("keeps the strong NPCs away from the road: it can be walked to the west end and the cape without aggro", () => {
    const strong = spawns.map((m) => ({ ...m, npc: NPC_TYPES.find((t) => t.spawnMarker === m.type)! })).filter((m) => !m.npc.name.startsWith("Baby "));
    for (const [x, y] of [[326, 622], [312, 650], [272, 662], [232, 666], [190, 678], [150, 674], [112, 680], [78, 704], [54, 730], [36, 748], [222, 694], [212, 728], [220, 762], [218, 790]]) {
      expect(terrainAt(TOWN_MAP, x, y)).toBe("ground");
      for (const m of strong) expect(Math.hypot(m.tileX - x, m.tileY - y) * 10).toBeGreaterThan(m.npc.aggroRange);
    }
  });
});
