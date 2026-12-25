import { describe, it, expect } from "vitest";
import { SMITHY_MAP, TILE_SIZE } from "@prymoris/shared";
import { regionPixels } from "./terrainChunks";
import { besideFloor, floorboardsPainter, innerDoorPainter, innerWallPainter } from "./interiorTexture";
import { chunkPainter } from "./terrain";

/** The colors of the pixels of one tile of the smithy, painted with `painter`. */
function tileColors(tileX: number, tileY: number, painter = chunkPainter) {
  const chunk = regionPixels(SMITHY_MAP, tileX, tileY, 1, 1, painter);
  const colors: [number, number, number][] = [];
  for (let i = 0; i < chunk.pixels.length; i += 4) colors.push([chunk.pixels[i], chunk.pixels[i + 1], chunk.pixels[i + 2]]);
  return colors;
}
const isBlack = ([r, g, b]: [number, number, number]) => r === 0 && g === 0 && b === 0;
const brightness = ([r, g, b]: [number, number, number]) => r + g + b;

describe("the inside of the smithy", () => {
  it("floorboards are brown planks with darker seams", () => {
    const colors = tileColors(3, 6, floorboardsPainter);
    expect(colors.every(([r, , b]) => r > b)).toBe(true);
    expect(new Set(colors.map(brightness)).size).toBeGreaterThan(2);
  });

  it("a wall next to the floor is stone; a wall with no floor near it is black", () => {
    // (0, 5) is the west wall of the west wing; (12, 1) lies between the wings, far from any floor.
    expect(besideFloor(SMITHY_MAP, 0, 5)).toBe(true);
    expect(besideFloor(SMITHY_MAP, 12, 1)).toBe(false);
    expect(tileColors(0, 5, innerWallPainter).some(isBlack)).toBe(false);
    expect(tileColors(12, 1, innerWallPainter).every(isBlack)).toBe(true);
  });

  it("the door is wood in a dark frame, and the map draws every terrain of the inside with its own painter", () => {
    const door = tileColors(0, 11, innerDoorPainter);
    expect(new Set(door.map(brightness)).size).toBeGreaterThan(1);
    expect(tileColors(0, 11)).toEqual(door);
    expect(tileColors(3, 6)).toEqual(tileColors(3, 6, floorboardsPainter));
    expect(tileColors(0, 5)).toEqual(tileColors(0, 5, innerWallPainter));
    expect(tileColors(0, 0).length).toBe(TILE_SIZE * TILE_SIZE);
  });
});
