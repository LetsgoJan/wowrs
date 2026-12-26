import { describe, it, expect } from "vitest";
import { TILE_SIZE } from "./constants";
import { isBlocked, tileCenter, terrainAt } from "./map";
import { BANKER_PLACE } from "./bank";
import { CAPTAIN_PLACE } from "./barracks";
import { SHOPKEEPER_PLACE, STORE_RANGE } from "./generalStore";
import { BANK_HOUSE, BANK_MAP, BARRACKS, BARRACKS_MAP, DOORS, STORE, STORE_MAP, INTERIOR_IDS, INTERIORS, KITCHEN, KITCHEN_MAP, MAPS, SMITHY, SMITHY_MAP, TOWN_MAP } from "./maps";
import { mapObstacles, mapPlaceLabels } from "./workObjects";
import { BALL_RADIUS } from "./constants";
import { FURNITURE, mapFurniture } from "./furniture";
import { mapJobNpcs, mapStations } from "./jobStations";
import { mapWorkObjects } from "./workObjects";
import { isBlockedAt } from "./terrainShape";
import { JOB_START_RANGE } from "./jobs";
import type { GameMap } from "./map";

const SMITHY_THINGS = ["furnace", "oreCrate", "barRack", "smithSpawn"];

describe("the inside of the smithy", () => {
  it("has the shape of the house on the town map: walls on its edge, floorboards inside", () => {
    // The house is an H of 24 x 14 tiles from tile (1483, 586) on the town map.
    expect([SMITHY_MAP.width, SMITHY_MAP.height]).toEqual([24, 14]);
    for (let y = 0; y < 14; y++) {
      for (let x = 0; x < 24; x++) {
        const outside = terrainAt(TOWN_MAP, 1483 + x, 586 + y);
        const inside = terrainAt(SMITHY_MAP, x, y);
        if (outside !== "house") expect(inside, `${x},${y}`).toBe("innerWall");
        if (inside === "floorboards") expect(outside).toBe("house");
      }
    }
    // The hall between the wings is 4 tiles wide inside: room for a ball.
    expect([5, 6, 7, 8].map((y) => terrainAt(SMITHY_MAP, 12, y))).toEqual(Array(4).fill("floorboards"));
    expect([terrainAt(SMITHY_MAP, 12, 4), terrainAt(SMITHY_MAP, 12, 9)]).toEqual(["innerWall", "innerWall"]);
  });

  it("has its door in the same place as outside", () => {
    expect([10, 11, 12].map((y) => terrainAt(SMITHY_MAP, 0, y))).toEqual(["innerDoor", "innerDoor", "innerDoor"]);
    expect([10, 11, 12].map((y) => terrainAt(TOWN_MAP, 1482, 586 + y))).toEqual(["door", "door", "door"]);
    expect(SMITHY.outside).toEqual({ x: tileCenter(1482), y: tileCenter(597), arrive: { x: tileCenter(1480), y: tileCenter(597) } });
    expect(SMITHY.inside).toEqual({ x: tileCenter(0), y: tileCenter(11), arrive: { x: tileCenter(2), y: tileCenter(11) } });
  });

  it("a player comes out of the door on walkable ground, on both sides", () => {
    for (const door of DOORS) {
      const map = MAPS[door.to];
      const tx = Math.floor(door.arrive.x / TILE_SIZE);
      const ty = Math.floor(door.arrive.y / TILE_SIZE);
      for (const [dx, dy] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]]) expect(isBlocked(map, tx + dx, ty + dy)).toBe(false);
    }
  });

  it("has the furnace, the ore crate, the bar rack and the smith inside, and the town has them no more", () => {
    expect(SMITHY_MAP.markers.map((m) => m.type).sort()).toEqual([...SMITHY_THINGS, "playerSpawn"].sort());
    expect(TOWN_MAP.markers.filter((m) => SMITHY_THINGS.includes(m.type))).toEqual([]);
    for (const m of SMITHY_MAP.markers) expect(terrainAt(SMITHY_MAP, m.tileX, m.tileY)).toBe("floorboards");
  });
});

/** Checks that an inside has the shape of the house from tile (left, top) on the town map, `width` x `height`. */
function expectShapeOfHouse(map: typeof SMITHY_MAP, left: number, top: number, width: number, height: number) {
  expect([map.width, map.height]).toEqual([width, height]);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const outside = terrainAt(TOWN_MAP, left + x, top + y);
      const inside = terrainAt(map, x, y);
      if (outside !== "house") expect(inside, `${x},${y}`).toBe("innerWall");
      if (inside === "floorboards") expect(outside).toBe("house");
    }
  }
}

const KITCHEN_THINGS = ["fireplace", "meatBarrel", "cookSpawn", "servingTable"];

describe("the inside of the kitchen", () => {
  it("has the shape of the house: a rectangle of 15 x 13 tiles from tile (1397, 626)", () => {
    expectShapeOfHouse(KITCHEN_MAP, 1397, 626, 15, 13);
  });

  it("has its door in the middle of the east side, the same as outside", () => {
    expect([5, 6, 7].map((y) => terrainAt(KITCHEN_MAP, 14, y))).toEqual(["innerDoor", "innerDoor", "innerDoor"]);
    expect([631, 632, 633].map((y) => terrainAt(TOWN_MAP, 1412, y))).toEqual(["door", "door", "door"]);
    expect(KITCHEN.outside).toEqual({ x: tileCenter(1412), y: tileCenter(632), arrive: { x: tileCenter(1414), y: tileCenter(632) } });
    expect(KITCHEN.inside).toEqual({ x: tileCenter(14), y: tileCenter(6), arrive: { x: tileCenter(12), y: tileCenter(6) } });
  });

  it("has the fireplace, the meat barrel, the cook and the serving table inside, and the town has them no more", () => {
    expect(KITCHEN_MAP.markers.map((m) => m.type).sort()).toEqual([...KITCHEN_THINGS, "playerSpawn"].sort());
    expect(TOWN_MAP.markers.filter((m) => KITCHEN_THINGS.includes(m.type))).toEqual([]);
    for (const m of KITCHEN_MAP.markers) expect(terrainAt(KITCHEN_MAP, m.tileX, m.tileY)).toBe("floorboards");
  });
});

describe("the inside of the bank", () => {
  it("has the shape of the house: an L of 29 x 17 tiles from tile (1480, 630)", () => {
    expectShapeOfHouse(BANK_MAP, 1480, 630, 29, 17);
  });

  it("has its door on the west side, 2 tiles south of the corner, the same as outside", () => {
    expect([2, 3, 4].map((y) => terrainAt(BANK_MAP, 0, y))).toEqual(["innerDoor", "innerDoor", "innerDoor"]);
    expect([632, 633, 634].map((y) => terrainAt(TOWN_MAP, 1479, y))).toEqual(["door", "door", "door"]);
    expect(BANK_HOUSE.outside).toEqual({ x: tileCenter(1479), y: tileCenter(633), arrive: { x: tileCenter(1477), y: tileCenter(633) } });
    expect(BANK_HOUSE.inside).toEqual({ x: tileCenter(0), y: tileCenter(3), arrive: { x: tileCenter(2), y: tileCenter(3) } });
  });

  it("has the Banker on the floor behind the counter, and nothing else as a marker", () => {
    expect([BANKER_PLACE.x, BANKER_PLACE.y]).toEqual([tileCenter(7), tileCenter(11)]);
    expect(terrainAt(BANK_MAP, 7, 11)).toBe("floorboards");
    for (const y of [8, 9]) expect([1, 7, 15].map((x) => terrainAt(BANK_MAP, x, y))).toEqual(["furniture", "furniture", "furniture"]);
    expect(BANK_MAP.markers.map((m) => m.type)).toEqual(["playerSpawn"]);
  });
});

describe("the inside of the General Store", () => {
  it("has the shape of the house: an L of 30 x 24 tiles from tile (1372, 631)", () => {
    expectShapeOfHouse(STORE_MAP, 1372, 631, 30, 24);
  });

  it("has its door on the north side of the north wing, the same as outside", () => {
    expect([6, 7, 8].map((x) => terrainAt(STORE_MAP, x, 0))).toEqual(["innerDoor", "innerDoor", "innerDoor"]);
    expect([1378, 1379, 1380].map((x) => terrainAt(TOWN_MAP, x, 630))).toEqual(["door", "door", "door"]);
    expect(STORE.outside).toEqual({ x: tileCenter(1379), y: tileCenter(630), arrive: { x: tileCenter(1379), y: tileCenter(628) } });
    expect(STORE.inside).toEqual({ x: tileCenter(7), y: tileCenter(0), arrive: { x: tileCenter(7), y: tileCenter(2) } });
  });

  it("has the Shopkeeper on the floor behind the counter, and nothing else as a marker", () => {
    expect(terrainAt(STORE_MAP, 20, 19)).toBe("floorboards");
    expect([13, 20, 28].map((x) => terrainAt(STORE_MAP, x, 16))).toEqual(["furniture", "furniture", "furniture"]);
    expect([18, 22].map((y) => terrainAt(STORE_MAP, 13, y))).toEqual(["furniture", "furniture"]);
    expect(STORE_MAP.markers.map((m) => m.type)).toEqual(["playerSpawn"]);
  });
});

describe("the inside of the barracks", () => {
  it("has the shape of the house: an L of 26 x 28 tiles from tile (1378, 549)", () => {
    expectShapeOfHouse(BARRACKS_MAP, 1378, 549, 26, 28);
  });

  it("has its front door on the south side, the same as outside", () => {
    expect([1, 2, 3].map((x) => terrainAt(BARRACKS_MAP, x, 27))).toEqual(["innerDoor", "innerDoor", "innerDoor"]);
    expect([1379, 1380, 1381].map((x) => terrainAt(TOWN_MAP, x, 577))).toEqual(["door", "door", "door"]);
    expect(BARRACKS.inside.arrive).toEqual({ x: tileCenter(2), y: tileCenter(25) });
  });

  it("has the Captain on the floor behind the desk, seven beds, and nothing as a marker", () => {
    expect(terrainAt(BARRACKS_MAP, 5, 2)).toBe("floorboards");
    expect(terrainAt(BARRACKS_MAP, 5, 4)).toBe("furniture");
    expect(mapFurniture(BARRACKS_MAP).filter((f) => f.type === "bed")).toHaveLength(7);
    expect(BARRACKS_MAP.markers.map((m) => m.type)).toEqual(["playerSpawn"]);
  });
});

describe("the houses with an inside", () => {
  it("are the smithy, the kitchen, the bank, the General Store and the barracks, each with a door both ways", () => {
    expect(INTERIOR_IDS).toEqual(["smithy", "kitchen", "bank", "store", "barracks"]);
    for (const id of INTERIOR_IDS) {
      // The barracks also have a back door, to the arena (see arena.test.ts).
      const doors = id === "barracks" ? 2 : 1;
      expect(DOORS.filter((d) => d.from === "town" && d.to === id)).toHaveLength(doors);
      expect(DOORS.filter((d) => d.from === id && d.to === "town")).toHaveLength(doors);
    }
  });

  it("they are named above their door, once", () => {
    const labels = mapPlaceLabels(TOWN_MAP);
    for (const id of INTERIOR_IDS) {
      const { label, outside } = INTERIORS[id];
      expect(labels.filter((l) => l.text === label)).toEqual([{ text: label, x: outside.x, y: expect.any(Number) }]);
      expect(labels.find((l) => l.text === label)!.y).toBeLessThan(outside.y);
    }
  });
});

/**
 * Where a ball can go inside, from the door: the middles (on a grid of 5 units) where a ball fits between the walls,
 * the furniture and the objects and people, reachable from where a player comes in.
 */
function reachable(map: GameMap, start: { x: number; y: number }, people: readonly { x: number; y: number; radius: number }[]) {
  const step = 5;
  const circles = [...mapObstacles(map), ...people];
  const fits = (x: number, y: number) => {
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2;
      if (isBlockedAt(map, x + Math.cos(a) * (BALL_RADIUS - 0.5), y + Math.sin(a) * (BALL_RADIUS - 0.5))) return false;
    }
    return !isBlockedAt(map, x, y) && circles.every((c) => Math.hypot(c.x - x, c.y - y) >= c.radius + BALL_RADIUS);
  };
  const key = (x: number, y: number) => `${x},${y}`;
  const seen = new Set<string>();
  const points: { x: number; y: number }[] = [];
  const todo = [{ x: Math.round(start.x / step) * step, y: Math.round(start.y / step) * step }];
  while (todo.length > 0) {
    const p = todo.pop()!;
    if (seen.has(key(p.x, p.y))) continue;
    seen.add(key(p.x, p.y));
    if (!fits(p.x, p.y)) continue;
    points.push(p);
    for (const [dx, dy] of [[step, 0], [-step, 0], [0, step], [0, -step]]) todo.push({ x: p.x + dx, y: p.y + dy });
  }
  return points;
}

/** Can a ball get within reach (E) of this spot? */
const canReach = (points: { x: number; y: number }[], spot: { x: number; y: number; radius: number }) =>
  points.some((p) => Math.hypot(p.x - spot.x, p.y - spot.y) - BALL_RADIUS - spot.radius <= JOB_START_RANGE);

describe("the furniture of the houses", () => {
  it("stands on the floor; blocking furniture turns its tiles into furniture tiles, flat things do not", () => {
    for (const id of INTERIOR_IDS) {
      const map = INTERIORS[id].map;
      expect(mapFurniture(map).length, id).toBeGreaterThan(0);
      for (const f of mapFurniture(map)) {
        for (let y = f.tileY; y < f.tileY + f.height; y++) {
          for (let x = f.tileX; x < f.tileX + f.width; x++) expect(terrainAt(map, x, y), `${f.type} ${x},${y}`).toBe(FURNITURE[f.type].blocking ? "furniture" : "floorboards");
        }
      }
    }
    expect(mapFurniture(TOWN_MAP)).toEqual([]);
  });

  it("leaves a way from the door to every job object, supply and deposit object, job NPC, the Banker, the Shopkeeper and the Captain", () => {
    for (const id of INTERIOR_IDS) {
      const map = INTERIORS[id].map;
      const npcs = mapJobNpcs(map).map(({ x, y }) => ({ x, y, radius: BALL_RADIUS }));
      const people = id === "bank" ? [...npcs, BANKER_PLACE] : id === "store" ? [...npcs, SHOPKEEPER_PLACE] : id === "barracks" ? [...npcs, CAPTAIN_PLACE] : npcs;
      const points = reachable(map, INTERIORS[id].inside.arrive, people);
      for (const spot of [...mapWorkObjects(map), ...mapStations(map), ...people]) expect(canReach(points, spot), `${id}: ${spot.x}, ${spot.y}`).toBe(true);
    }
  });

  it("the smithy and the kitchen can be walked through: every part of the house can be reached", () => {
    for (const id of ["smithy", "kitchen"] as const) {
      const map = INTERIORS[id].map;
      const npcs = mapJobNpcs(map).map(({ x, y }) => ({ x, y, radius: BALL_RADIUS }));
      const points = reachable(map, INTERIORS[id].inside.arrive, npcs);
      // Every corner area of the house has a reachable point in it.
      const corners = id === "smithy" ? [[4, 3], [3, 11], [20, 7], [12, 6]] : [[6, 2], [3, 9], [11, 3], [11, 9]];
      for (const [tx, ty] of corners) expect(points.some((p) => Math.hypot(p.x - tileCenter(tx), p.y - tileCenter(ty)) <= 15), `${id} ${tx},${ty}`).toBe(true);
    }
  });

  it("the barracks can be walked through: the guardroom, the Captain's corner and the dormitory", () => {
    const points = reachable(BARRACKS_MAP, BARRACKS.inside.arrive, [CAPTAIN_PLACE]);
    for (const [tx, ty] of [[2, 25], [10, 24], [3, 10], [8, 2], [13, 2], [14, 7], [19, 10], [23, 6]]) expect(points.some((p) => Math.hypot(p.x - tileCenter(tx), p.y - tileCenter(ty)) <= 15), `${tx},${ty}`).toBe(true);
  });

  it("players stay in front of the counter of the bank and out of the vault", () => {
    const points = reachable(BANK_MAP, BANK_HOUSE.inside.arrive, [BANKER_PLACE]);
    expect(points.length).toBeGreaterThan(100);
    expect(points.every((p) => p.y < 8 * TILE_SIZE && p.x < 16 * TILE_SIZE)).toBe(true);
  });

  it("players stay in front of the counter of the General Store, and can sell from there", () => {
    const points = reachable(STORE_MAP, STORE.inside.arrive, [SHOPKEEPER_PLACE]);
    expect(points.length).toBeGreaterThan(100);
    const behind = (p: { x: number; y: number }) => p.x >= 13 * TILE_SIZE && p.y >= 16 * TILE_SIZE;
    expect(points.some(behind)).toBe(false);
    expect(points.some((p) => Math.hypot(p.x - SHOPKEEPER_PLACE.x, p.y - SHOPKEEPER_PLACE.y) <= STORE_RANGE)).toBe(true);
    // The whole shop floor can be walked: both wings.
    for (const [tx, ty] of [[4, 4], [13, 10], [5, 18], [25, 14]]) expect(points.some((p) => Math.hypot(p.x - tileCenter(tx), p.y - tileCenter(ty)) <= 15), `${tx},${ty}`).toBe(true);
  });
});
