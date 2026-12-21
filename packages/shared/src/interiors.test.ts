import { describe, it, expect } from "vitest";
import { TILE_SIZE } from "./constants";
import { isBlocked, tileCenter, terrainAt } from "./map";
import { DOORS, SMITHY, SMITHY_MAP, TOWN_MAP } from "./maps";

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
      const map = door.to === "town" ? TOWN_MAP : SMITHY_MAP;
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
