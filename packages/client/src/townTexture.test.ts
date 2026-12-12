import { describe, it, expect } from "vitest";
import { TILE_SIZE, parseMap } from "@wowrs/shared";
import { chunkPainter } from "./terrain";
import { chunkPixels, hexToRgb } from "./terrainChunks";
import { DOOR_COLOR, PIER_COLOR, SHIP_DECK_COLOR, SHIP_HULL_COLOR, WALL_GAP_COLOR, terrainGroups } from "./townTexture";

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

/** Red channel the dark door frame stays below. */
const frameMax = 80;

describe("town tiles", () => {
  it("draws a door with a frame, planks and one knob in the middle", () => {
    const m = map(["aaaaa", "a###a", "a+++a", "aPaaa"]);
    const wood = hexToRgb(DOOR_COLOR);
    expect(pixel(m, TILE_SIZE + 5, 2 * TILE_SIZE)[0]).toBeLessThan(wood[0] * 0.6); // the frame along the house
    expect(pixel(m, TILE_SIZE, 2 * TILE_SIZE + 5)[0]).toBeLessThan(wood[0] * 0.6); // the frame at the left end
    // No frame where two tiles of the door meet.
    expect(pixel(m, 2 * TILE_SIZE, 2 * TILE_SIZE + 5)[0]).toBeGreaterThan(frameMax);
    expect(pixel(m, 2 * TILE_SIZE + 5, 2 * TILE_SIZE + 5)[0]).toBeGreaterThan(200); // the brass knob in the middle
  });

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
});
