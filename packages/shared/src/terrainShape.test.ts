import { describe, it, expect } from "vitest";
import { TILE_SIZE } from "./constants";
import { BLOCKING_TERRAINS, parseMap } from "./map";
import { blockingShapes, closestOnPolygon, cutCorner, terrainAtPoint } from "./terrainShape";

const T = TILE_SIZE;
const blocking = (t: Parameters<Parameters<typeof blockingShapes>[3]>[0]) => BLOCKING_TERRAINS.has(t);

describe("the shape of the terrain", () => {
  // g g w w
  // g g g w
  // g g g P
  const stairs = parseMap(4, 3, "ggww" + "gggw" + "gggP");

  it("cuts a corner where both neighbours have the same other terrain", () => {
    expect(cutCorner(stairs, 2, 1, 1, -1)).toBe("water"); // the ground tile loses its top right corner
    expect(cutCorner(stairs, 3, 1, -1, 1)).toBe("ground"); // the water tile gets ground in its bottom left
    expect(cutCorner(stairs, 1, 1, 1, -1)).toBeNull();
  });

  it("the terrain at a point follows the diagonal line", () => {
    // The line goes from the middle of the top of tile (2, 1) to the middle of the bottom of tile (3, 1).
    expect(terrainAtPoint(stairs, 2.9 * T, 1.1 * T)).toBe("water");
    expect(terrainAtPoint(stairs, 2.6 * T, 1.4 * T)).toBe("ground");
    expect(terrainAtPoint(stairs, 3.1 * T, 1.9 * T)).toBe("ground");
    expect(terrainAtPoint(stairs, 3.4 * T, 1.6 * T)).toBe("water");
    expect(terrainAtPoint(stairs, -1, 5)).toBeNull();
  });

  it("gives the blocking parts of a tile as polygons", () => {
    // Water blocks: tile (3, 1) without its bottom left corner, and tile (2, 1) has a water triangle.
    expect(blockingShapes(stairs, 3, 1, blocking)).toEqual([
      [[3 * T, T], [4 * T, T], [4 * T, 2 * T], [3.5 * T, 2 * T], [3 * T, 1.5 * T]],
    ]);
    expect(blockingShapes(stairs, 2, 1, blocking)).toEqual([[[2.5 * T, T], [3 * T, T], [3 * T, 1.5 * T]]]);
    expect(blockingShapes(stairs, 0, 0, blocking)).toEqual([]);
    expect(blockingShapes(stairs, 3, 0, blocking)).toEqual([[[3 * T, 0], [4 * T, 0], [4 * T, T], [3 * T, T]]]);
  });

  it("finds the closest point of a polygon", () => {
    const triangle = [[0, 10], [0, 0], [10, 0]] as const;
    expect(closestOnPolygon(triangle, 10, 10)).toEqual({ x: 5, y: 5, inside: false });
    expect(closestOnPolygon(triangle, -3, 4)).toEqual({ x: 0, y: 4, inside: false });
    expect(closestOnPolygon(triangle, 1, 1).inside).toBe(true);
  });
});
