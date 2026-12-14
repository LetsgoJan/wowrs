import { describe, it, expect } from "vitest";
import { isBlocked, terrainAt, tileCenter } from "./map";
import { MAPS, TOWN_MAP } from "./maps";
import { NPC_TYPES, STONECROWN_NPCS } from "./npcs";
import { ZONES, zoneAt } from "./zones";

/** The town and the Driftmoor Coast start at this tile column; west of it is Eldergrove. */
const EAST = 490;
/** North of this tile row is Stonecrown; tile rows in these tests count from here. */
const NORTH = 400;
/** The index of a tile in what reachable() returns. */
const tileAt = (x: number, y: number) => (NORTH + y) * TOWN_MAP.width + x;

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
    expect(zoneAt("town", tileCenter(EAST + 276), tileCenter(NORTH + 600))?.name).toBe("Driftmoor Coast");
    expect(zoneAt("town", tileCenter(EAST + 276), tileCenter(NORTH + 287))).toBeNull(); // the town square
    expect(zoneAt("frelyord", tileCenter(EAST + 276), tileCenter(NORTH + 600))).toBeNull();
  });
});

describe("the mountains north of the town", () => {
  it("have the quarry west of the street and the frozen lake east of it, both within reach of a ball", () => {
    const { width } = TOWN_MAP;
    // A ball is wider than a tile: only count tiles with free tiles around them.
    const tight = (x: number, y: number) => [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => isBlocked(TOWN_MAP, x + dx, y + dy));
    const reach = reachable(tight);
    const spots = (types: string[]) => TOWN_MAP.markers.filter((m) => types.includes(m.type));
    for (const m of spots(["oreRock", "oreCart", "minerSpawn"])) expect([m.type, m.tileX < 750, reach[m.tileY * width + m.tileX]]).toEqual([m.type, true, 1]);
    for (const m of spots(["iceSpot", "iceSled", "iceSawyerSpawn"])) expect([m.type, m.tileX > 760, reach[m.tileY * width + m.tileX]]).toEqual([m.type, true, 1]);
  });

  it("are rock west of the street, not snowy mountains", () => {
    for (let y = 340; y < 530; y++) for (let x = 0; x < 750; x++) if (terrainAt(TOWN_MAP, x, y) === "snowyMountain") expect([x, y]).toBeNull();
  });
});

describe("the Driftmoor Coast", () => {
  const reach = reachable();
  // Tile columns here count from the west edge of the Driftmoor Coast.
  const canReach = (x: number, y: number) => reach[tileAt(EAST + x, y)] === 1;
  const spawns = TOWN_MAP.markers.filter((m) => m.tileX >= EAST && m.tileY >= NORTH + 432).map((m) => ({ ...m, tileX: m.tileX - EAST, tileY: m.tileY - NORTH }));

  it("can be walked from the town to the cape, the village, the cove, the stone circle, the island, the west end and the beach", () => {
    for (const [x, y] of [[218, 790], [366, 570], [86, 746], [98, 560], [334, 756], [36, 748], [400, 430], [276, 440]]) {
      expect([x, y, canReach(x, y)]).toEqual([x, y, true]);
    }
  });

  it("has only one way into the hidden cove", () => {
    const closed = reachable((x, y) => Math.hypot(x - EAST - 68, y - NORTH - 743) < 6);
    expect(closed[tileAt(EAST + 36, 748)]).toBe(1); // the road goes on
    expect(closed[tileAt(EAST + 86, 746)]).toBe(0);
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
      expect(terrainAt(TOWN_MAP, EAST + x, NORTH + y)).toBe("ground");
      for (const m of strong) expect(Math.hypot(m.tileX - x, m.tileY - y) * 10).toBeGreaterThan(m.npc.aggroRange);
    }
  });
});

/** Places all along the main path of Eldergrove: the west road, the loop and the coast road. */
const MAIN_PATH = [
  [470, 290], [439, 310], [405, 330], [380, 315], [317, 278], [277, 262], [227, 275], [169, 313], [140, 371], [110, 427],
  [102, 472], [147, 527], [191, 577], [259, 596], [309, 599], [367, 581], [420, 548], [425, 476], [435, 418], [400, 353],
  [474, 736], [441, 721], [428, 692], [394, 640], [399, 587],
];

describe("Eldergrove", () => {
  const reach = reachable();
  const canReach = (x: number, y: number) => reach[tileAt(x, y)] === 1;

  it("is everything west of the town and the Driftmoor Coast", () => {
    expect(zoneAt("town", tileCenter(EAST - 1), tileCenter(NORTH + 285))?.name).toBe("Eldergrove"); // the west road
    expect(zoneAt("town", tileCenter(EAST), tileCenter(NORTH + 285))).toBeNull(); // the woodcutter's clearing
    expect(zoneAt("town", tileCenter(EAST - 1), tileCenter(NORTH + 740))?.name).toBe("Eldergrove"); // the coast road
    expect(zoneAt("town", tileCenter(EAST), tileCenter(NORTH + 740))?.name).toBe("Driftmoor Coast");
  });

  it("can be walked to the ancient tree, the lake and its island, the lumber camp, the ruin, the swamp and the beach", () => {
    for (const [x, y] of [[300, 430], [308, 222], [334, 186], [438, 190], [52, 256], [76, 510], [168, 780], [312, 766], [20, 764]]) {
      expect([x, y, canReach(x, y)]).toEqual([x, y, true]);
    }
  });

  it("has two ways in: the west road of the town and the coast road", () => {
    const seam = (from: number, to: number) => (x: number, y: number) => x === EAST && y >= NORTH + from && y < NORTH + to;
    const at = tileAt(300, 430); // the ancient tree
    expect(reachable(seam(432, 850))[at]).toBe(1); // only the west road
    expect(reachable(seam(0, 432))[at]).toBe(1); // only the coast
    expect(reachable(seam(0, 850))[at]).toBe(0);
  });

  it("has no places that are closed off, except its island in the sea", () => {
    let closed = 0;
    for (let y = 0; y < 805; y++) for (let x = 0; x < EAST; x++) if (!isBlocked(TOWN_MAP, x, NORTH + y) && !canReach(x, y)) closed++;
    expect(closed).toBe(0);
  });

  const spawns = TOWN_MAP.markers
    .filter((m) => m.tileX < EAST && m.tileY >= NORTH && m.type !== "ancientTree")
    .map((m) => ({ ...m, tileY: m.tileY - NORTH, npc: NPC_TYPES.find((t) => t.spawnMarker === m.type)! }));

  it("has NPCs that players can reach: weak ones in the east, stronger ones in the middle, wolves and ents deep in the west", () => {
    expect(spawns).toHaveLength(59);
    for (const { npc, tileX, tileY } of spawns) {
      expect([tileX, tileY, canReach(tileX, tileY)]).toEqual([tileX, tileY, true]);
      const part = tileX > 400 ? "east" : tileX > 180 ? "middle" : "west";
      expect([npc.name, part]).toEqual([npc.name, npc.name.startsWith("Baby ") ? "east" : ["Wolf", "Ent"].includes(npc.name) ? "west" : "middle"]);
    }
  });

  it("keeps the strong NPCs away from the main path: the whole loop can be walked without aggro", () => {
    const strong = spawns.filter((m) => !m.npc.name.startsWith("Baby "));
    for (const [x, y] of MAIN_PATH) {
      expect([x, y, terrainAt(TOWN_MAP, x, NORTH + y)]).toEqual([x, y, "ground"]);
      for (const m of strong) expect(Math.hypot(m.tileX - x, m.tileY - y) * 10).toBeGreaterThan(m.npc.aggroRange);
    }
  });
});

describe("Stonecrown", () => {
  // Tile rows here count from the top of the map.
  const reach = reachable();

  const spawns = TOWN_MAP.markers.filter((m) => m.tileY < NORTH).map((m) => ({ ...m, npc: NPC_TYPES.find((t) => t.spawnMarker === m.type)! }));

  it("has only its own NPCs, where players can reach them", () => {
    const count = (name: string) => spawns.filter((m) => m.npc.name === name).length;
    expect(STONECROWN_NPCS.map((name) => [name, count(name)])).toEqual([
      ["Mountain Goat", 18], ["Harpy", 14], ["Snow Leopard", 12], ["Storm Spirit", 14], ["Mountain Troll", 12], ["Stone Golem", 13], ["Dragon", 1],
    ]);
    expect(spawns).toHaveLength(84);
    for (const m of spawns) expect([m.tileX, m.tileY, reach[m.tileY * TOWN_MAP.width + m.tileX]]).toEqual([m.tileX, m.tileY, 1]);
  });

  it("has a safe pass: no NPC has aggro on a player in it", () => {
    for (const [x, y] of [[755, 399], [758, 370], [753, 338]]) {
      expect(terrainAt(TOWN_MAP, x, y)).toBe("ground");
      for (const m of spawns) expect(Math.hypot(m.tileX - x, m.tileY - y) * 10).toBeGreaterThan(m.npc.aggroRange);
    }
  });

  it("has the weaker NPCs in the low valleys near the pass", () => {
    for (const m of spawns.filter((s) => Math.hypot(s.tileX - 746, s.tileY - 300) < 100)) {
      expect(["Mountain Goat", "Harpy", "Snow Leopard"]).toContain(m.npc.name);
    }
  });

  it("starts in the pass, and does not include the beach", () => {
    expect(zoneAt("town", tileCenter(755), tileCenter(NORTH - 1))?.name).toBe("Stonecrown");
    expect(zoneAt("town", tileCenter(755), tileCenter(NORTH))).toBeNull();
    expect(zoneAt("town", tileCenter(862), tileCenter(84))?.name).toBe("Stonecrown");
    for (let y = 0; y < NORTH; y++) {
      for (let x = 0; x < TOWN_MAP.width; x++) {
        if (terrainAt(TOWN_MAP, x, y) === "sand") expect([x, y, zoneAt("town", tileCenter(x), tileCenter(y))]).toEqual([x, y, null]);
      }
    }
  });

  it("can be walked to the lake, the mine, the glacier, the fortress and the dragon's nest", () => {
    for (const [x, y] of [[420, 262], [96, 310], [52, 309], [148, 112], [540, 162], [862, 84]]) {
      expect([x, y, reach[y * TOWN_MAP.width + x]]).toEqual([x, y, 1]);
    }
  });

  it("has one way in: the pass north of the town", () => {
    const closed = reachable((x, y) => y === NORTH && Math.abs(x - 755) < 12);
    expect(closed[84 * TOWN_MAP.width + 862]).toBe(0);
    expect(closed[310 * TOWN_MAP.width + 96]).toBe(0);
    expect(closed[291 * TOWN_MAP.width + 975]).toBe(1); // the beach is not part of it
  });

  it("has no places that are closed off", () => {
    let closed = 0;
    for (let y = 0; y < NORTH; y++) for (let x = 0; x < TOWN_MAP.width; x++) if (!isBlocked(TOWN_MAP, x, y) && !reach[y * TOWN_MAP.width + x]) closed++;
    expect(closed).toBe(0);
  });
});
