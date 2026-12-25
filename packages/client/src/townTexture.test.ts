import { describe, it, expect } from "vitest";
import { TILE_SIZE, TOWN_MAP, parseMap, playerSpawnPoint, tileCenter } from "@prymoris/shared";
import { chunkPainter } from "./terrain";
import { chunkPixels, hexToRgb } from "./terrainChunks";
import { PIER_COLOR, SHIP_DECK_COLOR, SHIP_HULL_COLOR, WALL_GAP_COLOR, gateLayouts, terrainGroups } from "./townTexture";

/** Map codes: "#" house, "|" wooden wall, "=" pier, "^" ship, "a" grass, "P" player spawn. */
function map(rows: string[]) {
  return parseMap(rows[0].length, rows.length, rows.join(""));
}

function pixel(m: ReturnType<typeof map>, x: number, y: number): number[] {
  const chunk = chunkPixels(m, 0, 0, chunkPainter);
  const i = (y * chunk.width + x) * 4;
  return [chunk.pixels[i], chunk.pixels[i + 1], chunk.pixels[i + 2]];
}

describe("terrainGroups", () => {
  it("finds every group of connected tiles with its bounding box", () => {
    const m = map(["##a^^", "##a^^", "aaaaa", "#aPa^"]);
    expect(terrainGroups(m, "house")).toEqual([
      { x0: 0, y0: 0, x1: 1, y1: 1 },
      { x0: 0, y0: 3, x1: 0, y1: 3 },
    ]);
    expect(terrainGroups(m, "ship")).toEqual([
      { x0: 3, y0: 0, x1: 4, y1: 1 },
      { x0: 4, y0: 3, x1: 4, y1: 3 },
    ]);
  });

  it("does not connect diagonally", () => {
    expect(terrainGroups(map(["#a", "a#", "Pa"]), "house")).toHaveLength(2);
  });
});

describe("town tiles", () => {
  it("draws the wooden wall as posts along the wall with dark gaps between them", () => {
    const m = map(["||||", "aaPa"]);
    const gap = hexToRgb(WALL_GAP_COLOR);
    // A horizontal wall has two posts per tile, centered across the wall.
    expect(pixel(m, TILE_SIZE + 2, 5)).not.toEqual(gap);
    expect(pixel(m, TILE_SIZE + 7, 5)).not.toEqual(gap);
    expect(pixel(m, TILE_SIZE + 2, 0)).toEqual(gap);
  });

  it("draws the pier as planks with seams across its length", () => {
    const pier = hexToRgb(PIER_COLOR);
    const leftRight = map(["====", "aaPa"]);
    expect(pixel(leftRight, 4, 3)).not.toEqual(pier); // x = 4: a seam
    expect(pixel(leftRight, 5, 3)).toEqual(pier);
    const upDown = map(["=a", "=a", "=P"]);
    expect(pixel(upDown, 3, 4)).not.toEqual(pier); // y = 4: a seam
    expect(pixel(upDown, 3, 5)).toEqual(pier);
  });

  it("draws a ship as a hull along its edge with a lighter deck inside", () => {
    const m = map(["aaaaa", "a^^^a", "a^^^a", "a^^^a", "aaPaa"]);
    expect(pixel(m, TILE_SIZE, 2 * TILE_SIZE + 5)).toEqual(hexToRgb(SHIP_HULL_COLOR));
    expect(pixel(m, 2 * TILE_SIZE + 5, 2 * TILE_SIZE + 5)).toEqual(hexToRgb(SHIP_DECK_COLOR));
  });

  it("knows for every gate of the town which way it runs and which side is outside (away from the square)", () => {
    const spawn = playerSpawnPoint(TOWN_MAP);
    const gates = gateLayouts(TOWN_MAP);
    expect(gates).toHaveLength(4);
    for (const g of gates) {
      const cx = (tileCenter(g.x0) + tileCenter(g.x1)) / 2;
      const cy = (tileCenter(g.y0) + tileCenter(g.y1)) / 2;
      // A north or south gate runs left-right; outside is further from the square.
      const northSouth = Math.abs(cy - spawn.y) > Math.abs(cx - spawn.x);
      expect(g.leftRight).toBe(northSouth);
      expect(g.outside).toBe(Math.sign(northSouth ? cy - spawn.y : cx - spawn.x));
    }
    expect(gateLayouts(map(["aPa"]))).toEqual([]);
  });
});
