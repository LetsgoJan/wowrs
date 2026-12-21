import { describe, it, expect } from "vitest";
import { TILE_SIZE } from "./constants";
import { isBlocked, tileCenter, terrainAt } from "./map";
import { BANKER_PLACE } from "./bank";
import { BANK_HOUSE, BANK_MAP, DOORS, INTERIOR_IDS, INTERIORS, KITCHEN, KITCHEN_MAP, MAPS, SMITHY, SMITHY_MAP, TOWN_MAP } from "./maps";
import { mapPlaceLabels } from "./workObjects";

const SMITHY_THINGS = ["furnace", "oreCrate", "barRack", "smithSpawn"];

describe("the inside of the smithy", () => {
  it("has the shape of the house on the town map: walls on its edge, floorboards inside", () => {
    // The house is an H of 24 x 14 tiles from tile (801, 660) on the town map.
    expect([SMITHY_MAP.width, SMITHY_MAP.height]).toEqual([24, 14]);
    for (let y = 0; y < 14; y++) {
      for (let x = 0; x < 24; x++) {
        const outside = terrainAt(TOWN_MAP, 801 + x, 660 + y);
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
    expect([10, 11, 12].map((y) => terrainAt(TOWN_MAP, 800, 660 + y))).toEqual(["door", "door", "door"]);
    expect(SMITHY.outside).toEqual({ x: tileCenter(800), y: tileCenter(671), arrive: { x: tileCenter(798), y: tileCenter(671) } });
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
  it("has the shape of the house: a rectangle of 15 x 13 tiles from tile (715, 700)", () => {
    expectShapeOfHouse(KITCHEN_MAP, 715, 700, 15, 13);
  });

  it("has its door in the middle of the east side, the same as outside", () => {
    expect([5, 6, 7].map((y) => terrainAt(KITCHEN_MAP, 14, y))).toEqual(["innerDoor", "innerDoor", "innerDoor"]);
    expect([705, 706, 707].map((y) => terrainAt(TOWN_MAP, 730, y))).toEqual(["door", "door", "door"]);
    expect(KITCHEN.outside).toEqual({ x: tileCenter(730), y: tileCenter(706), arrive: { x: tileCenter(732), y: tileCenter(706) } });
    expect(KITCHEN.inside).toEqual({ x: tileCenter(14), y: tileCenter(6), arrive: { x: tileCenter(12), y: tileCenter(6) } });
  });

  it("has the fireplace, the meat barrel, the cook and the serving table inside, and the town has them no more", () => {
    expect(KITCHEN_MAP.markers.map((m) => m.type).sort()).toEqual([...KITCHEN_THINGS, "playerSpawn"].sort());
    expect(TOWN_MAP.markers.filter((m) => KITCHEN_THINGS.includes(m.type))).toEqual([]);
    for (const m of KITCHEN_MAP.markers) expect(terrainAt(KITCHEN_MAP, m.tileX, m.tileY)).toBe("floorboards");
  });
});

describe("the inside of the bank", () => {
  it("has the shape of the house: an L of 29 x 17 tiles from tile (798, 704)", () => {
    expectShapeOfHouse(BANK_MAP, 798, 704, 29, 17);
  });

  it("has its door on the west side, 2 tiles south of the corner, the same as outside", () => {
    expect([2, 3, 4].map((y) => terrainAt(BANK_MAP, 0, y))).toEqual(["innerDoor", "innerDoor", "innerDoor"]);
    expect([706, 707, 708].map((y) => terrainAt(TOWN_MAP, 797, y))).toEqual(["door", "door", "door"]);
    expect(BANK_HOUSE.outside).toEqual({ x: tileCenter(797), y: tileCenter(707), arrive: { x: tileCenter(795), y: tileCenter(707) } });
    expect(BANK_HOUSE.inside).toEqual({ x: tileCenter(0), y: tileCenter(3), arrive: { x: tileCenter(2), y: tileCenter(3) } });
  });

  it("has the Banker on the floor, 6 tiles east of the door, facing it", () => {
    expect([BANKER_PLACE.x, BANKER_PLACE.y]).toEqual([BANK_HOUSE.inside.arrive.x + 6 * TILE_SIZE, BANK_HOUSE.inside.arrive.y]);
    expect(terrainAt(BANK_MAP, Math.floor(BANKER_PLACE.x / TILE_SIZE), Math.floor(BANKER_PLACE.y / TILE_SIZE))).toBe("floorboards");
    expect(BANK_MAP.markers.map((m) => m.type)).toEqual(["playerSpawn"]);
  });
});

describe("the houses with an inside", () => {
  it("are the smithy, the kitchen and the bank, each with a door both ways", () => {
    expect(INTERIOR_IDS).toEqual(["smithy", "kitchen", "bank"]);
    for (const id of INTERIOR_IDS) {
      expect(DOORS.filter((d) => d.from === "town" && d.to === id)).toHaveLength(1);
      expect(DOORS.filter((d) => d.from === id && d.to === "town")).toHaveLength(1);
    }
  });

  it("the smithy and the kitchen are named above their door; the bank on its roof", () => {
    const labels = mapPlaceLabels(TOWN_MAP);
    for (const id of ["smithy", "kitchen"] as const) {
      const { label, outside } = INTERIORS[id];
      expect(labels.find((l) => l.text === label)).toMatchObject({ x: outside.x });
    }
    expect(INTERIORS.bank.label).toBeNull();
  });
});
