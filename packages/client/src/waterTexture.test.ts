import { describe, it, expect } from "vitest";
import { TILE_SIZE, parseMap, terrainAt } from "@prymoris/shared";
import { FOAM_WIDTH, WATER_DEEP_COLOR, WATER_DEEP_TILES, drawWater, periodicNoise, waterColor, waterPattern } from "./waterTexture";
import { chunkPainter } from "./terrain";
import { chunkPixels, hexToRgb, type ChunkPixels } from "./terrainChunks";
import { visualTerrainAt } from "./terrainShape";

const sum = ([r, g, b]: number[]) => r + g + b;

describe("periodicNoise", () => {
  it("lies in [-1, 1] and repeats every period", () => {
    for (let i = 0; i < 300; i++) {
      const x = i * 7.3;
      const y = i * 3.1;
      const v = periodicNoise(x, y, 16, 128, 5);
      expect(Math.abs(v)).toBeLessThanOrEqual(1);
      expect(periodicNoise(x + 128, y, 16, 128, 5)).toBeCloseTo(v, 9);
      expect(periodicNoise(x, y - 256, 16, 128, 5)).toBeCloseTo(v, 9);
    }
  });
});

describe("waterPattern", () => {
  it("varies, but only a little, and only repeats after 1792 pixels", () => {
    const values = new Set<number>();
    for (let i = 0; i < 2000; i++) {
      const f = waterPattern(i, i * 3);
      values.add(f);
      expect(f).toBeGreaterThan(0.9);
      expect(f).toBeLessThan(1.25);
      expect(waterPattern(i + 1792, i * 3 + 1792)).toBe(f);
    }
    expect(values.size).toBeGreaterThan(100);
  });
});

describe("waterColor", () => {
  it("is foam at the shore line and gets darker towards the deep water", () => {
    expect(sum(waterColor(0, 10, 10))).toBeGreaterThan(450);
    let previous = Infinity;
    for (const shore of [FOAM_WIDTH + 5, 20, 35, WATER_DEEP_TILES * TILE_SIZE]) {
      let total = 0;
      for (let i = 0; i < 200; i++) total += sum(waterColor(shore, i * 13, i * 7));
      expect(total).toBeLessThan(previous);
      previous = total;
    }
    const deep = hexToRgb(WATER_DEEP_COLOR);
    const far = waterColor(WATER_DEEP_TILES * TILE_SIZE * 3, 3, 3);
    far.forEach((c, i) => expect(Math.abs(c - deep[i])).toBeLessThanOrEqual(deep[i] * 0.3 + 2));
  });
});

describe("drawWater", () => {
  // 30 x 30 tiles of water with a ground island of 10 x 10 tiles (tiles 10..19).
  let codes = "";
  for (let ty = 0; ty < 30; ty++) for (let tx = 0; tx < 30; tx++) codes += tx >= 10 && tx < 20 && ty >= 10 && ty < 20 ? "g" : "w";
  const map = parseMap(30, 30, "P" + codes.slice(1));
  const isWater = (x: number, y: number) => terrainAt(map, Math.floor(x / TILE_SIZE), Math.floor(y / TILE_SIZE)) === "water";
  const floor = chunkPixels(map, 0, 0, chunkPainter);
  const drawn: ChunkPixels = { ...floor, pixels: floor.pixels.slice() };
  drawWater(map, drawn, 0, 0);
  const at = (c: ChunkPixels, x: number, y: number) => {
    const i = (y * c.width + x) * 4;
    return [c.pixels[i], c.pixels[i + 1], c.pixels[i + 2]];
  };

  it("changes land only in the corners of the island, which are cut off diagonally", () => {
    let changed = 0;
    for (let y = 0; y < floor.height; y++) {
      for (let x = 0; x < floor.width; x++) {
        if (isWater(x, y)) continue;
        const differs = sum(at(drawn, x, y)) !== sum(at(floor, x, y));
        expect(differs).toBe(visualTerrainAt(map, x, y) === "water");
        if (differs) changed++;
      }
    }
    // Triangles with sides of half a tile: 10 pixels in the left corners, 15 in the right ones
    // (which also get the pixels on the diagonal).
    expect(changed).toBe(2 * 10 + 2 * 15);
  });

  it("puts foam on the shore, shallow water near it and deep water far from it", () => {
    expect(sum(at(drawn, 150, 99))).toBeGreaterThan(400); // right at the island's top edge
    expect(sum(at(drawn, 150, 80))).toBeGreaterThan(sum(at(drawn, 150, 30)));
  });

  it("puts foam along the diagonal shore of the cut corners", () => {
    expect(sum(at(drawn, 101, 101))).toBeGreaterThan(400);
  });

  it("looks the same across chunk borders", () => {
    const ox = 85;
    const oy = 75;
    const part: ChunkPixels = { width: 120, height: 90, pixels: new Uint8ClampedArray(new ArrayBuffer(120 * 90 * 4)) };
    for (let y = 0; y < part.height; y++) {
      const from = ((oy + y) * floor.width + ox) * 4;
      part.pixels.set(floor.pixels.subarray(from, from + part.width * 4), y * part.width * 4);
    }
    drawWater(map, part, ox, oy);
    for (let y = 0; y < part.height; y++) {
      for (let x = 0; x < part.width; x++) expect(at(part, x, y)).toEqual(at(drawn, ox + x, oy + y));
    }
  });
});
