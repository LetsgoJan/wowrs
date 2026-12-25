import { describe, it, expect } from "vitest";
import { TILE_SIZE, parseMap } from "@prymoris/shared";
import { CHUNK_SIZE, CHUNK_TILES, chunkOnScreen, chunkPixels, chunksToKeep, flatPainter, hexToRgb, visibleChunks } from "./terrainChunks";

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

describe("chunksToKeep", () => {
  it("keeps more chunks than are on screen, also on the largest view", () => {
    const large = parseMap(1000, 1000, "g".repeat(1000 * 1000 - 1) + "P");
    const onScreen = visibleChunks(large, 5000, 5000, 5120, 2880).length;
    expect(onScreen).toBeGreaterThan(24);
    expect(chunksToKeep(onScreen)).toBeGreaterThan(onScreen);
    expect(chunksToKeep(4)).toBe(24);
  });
});

describe("chunkOnScreen", () => {
  const size = { width: CHUNK_SIZE, height: CHUNK_SIZE };

  it("puts chunks on whole pixels, against each other, at any zoom", () => {
    for (const zoom of [1, 1.25, 1.37]) {
      const view = { a: zoom, d: zoom, e: -101.06, f: 38.94 };
      const at = chunkOnScreen(view, 0, 0, size);
      const next = chunkOnScreen(view, 1, 1, size);
      for (const n of [...Object.values(at), ...Object.values(next)]) expect(Number.isInteger(n)).toBe(true);
      expect(next.x).toBe(at.x + at.width);
      expect(next.y).toBe(at.y + at.height);
    }
  });

  it("keeps the size of a chunk when not zoomed in", () => {
    expect(chunkOnScreen({ a: 1, d: 1, e: 0.4, f: 0.6 }, 0, 0, size)).toEqual({ x: 0, y: 1, ...size });
  });
});

describe("chunkPixels", () => {
  const painter = flatPainter({ ground: "#102030", water: "#0000ff" });

  it("covers a whole chunk, or the rest of the map at the edge", () => {
    expect(chunkPixels(map, 0, 0, painter)).toMatchObject({ width: CHUNK_SIZE, height: CHUNK_SIZE });
    const edge = chunkPixels(map, 1, 1, painter);
    expect(edge).toMatchObject({ width: (100 - CHUNK_TILES) * TILE_SIZE, height: (100 - CHUNK_TILES) * TILE_SIZE });
    expect(edge.pixels.length).toBe(edge.width * edge.height * 4);
  });

  it("paints every pixel with the painter, fully opaque", () => {
    const { pixels } = chunkPixels(map, 0, 0, painter);
    expect([...pixels.slice(0, 4)]).toEqual([0x10, 0x20, 0x30, 255]);
  });

  it("calls the painter once per tile, with the tile and its pixel position in the chunk", () => {
    const seen: number[][] = [];
    chunkPixels(parseMap(2, 2, "gggP"), 0, 0, (_m, tx, ty, _chunk, px0, py0) => seen.push([tx, ty, px0, py0]));
    expect(seen).toEqual([
      [0, 0, 0, 0],
      [1, 0, TILE_SIZE, 0],
      [0, 1, 0, TILE_SIZE],
      [1, 1, TILE_SIZE, TILE_SIZE],
    ]);
  });

  it("paints the last chunk of the map at the right tiles", () => {
    const seen: number[][] = [];
    chunkPixels(map, 1, 1, (_m, tx, ty, _chunk, px0, py0) => seen.push([tx, ty, px0, py0]));
    expect(seen[0]).toEqual([CHUNK_TILES, CHUNK_TILES, 0, 0]);
    expect(seen).toHaveLength((100 - CHUNK_TILES) ** 2);
  });
});

describe("hexToRgb", () => {
  it("parses #rrggbb", () => {
    expect(hexToRgb("#8cc152")).toEqual([0x8c, 0xc1, 0x52]);
  });
});
