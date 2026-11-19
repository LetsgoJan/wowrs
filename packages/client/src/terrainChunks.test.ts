import { describe, it, expect } from "vitest";
import { TILE_SIZE, parseMap } from "@wowrs/shared";
import { CHUNK_SIZE, CHUNK_TILES, chunkPixels, flatColorer, hexToRgb, visibleChunks } from "./terrainChunks";

/** 100 x 100 tiles of ground with the player spawn in a corner: 2 x 2 chunks, the last ones partial. */
const map = parseMap(100, 100, "g".repeat(100 * 100 - 1) + "P");

describe("visibleChunks", () => {
  it("lists the chunks on screen", () => {
    expect(CHUNK_SIZE).toBe(CHUNK_TILES * TILE_SIZE);
    expect(visibleChunks(map, 100, 100, 100, 100)).toEqual([{ cx: 0, cy: 0 }]);
    expect(visibleChunks(map, CHUNK_SIZE, CHUNK_SIZE, 100, 100)).toEqual([
      { cx: 0, cy: 0 },
      { cx: 1, cy: 0 },
      { cx: 0, cy: 1 },
      { cx: 1, cy: 1 },
    ]);
  });

  it("stays inside the map", () => {
    expect(visibleChunks(map, 0, 0, 10_000, 10_000)).toHaveLength(4);
    expect(visibleChunks(map, -5000, -5000, 100, 100)).toEqual([]);
  });
});

describe("chunkPixels", () => {
  const colorer = flatColorer({ ground: "#102030", water: "#0000ff" });

  it("covers a whole chunk, or the rest of the map at the edge", () => {
    expect(chunkPixels(map, 0, 0, colorer)).toMatchObject({ width: CHUNK_SIZE, height: CHUNK_SIZE });
    const edge = chunkPixels(map, 1, 1, colorer);
    expect(edge).toMatchObject({ width: (100 - CHUNK_TILES) * TILE_SIZE, height: (100 - CHUNK_TILES) * TILE_SIZE });
    expect(edge.pixels.length).toBe(edge.width * edge.height * 4);
  });

  it("colors every pixel with the colorer, fully opaque", () => {
    const { pixels } = chunkPixels(map, 0, 0, colorer);
    expect([...pixels.slice(0, 4)]).toEqual([0x10, 0x20, 0x30, 255]);
  });

  it("passes world coordinates and the tile to the colorer", () => {
    const seen: number[][] = [];
    chunkPixels(parseMap(2, 1, "gP"), 0, 0, (_m, x, y, tx, ty) => {
      if (y === 3) seen.push([x, tx, ty]);
      return [0, 0, 0];
    });
    expect(seen[0]).toEqual([0, 0, 0]);
    expect(seen[TILE_SIZE]).toEqual([TILE_SIZE, 1, 0]);
  });
});

describe("hexToRgb", () => {
  it("parses #rrggbb", () => {
    expect(hexToRgb("#8cc152")).toEqual([0x8c, 0xc1, 0x52]);
  });
});
