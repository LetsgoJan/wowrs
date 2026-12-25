import { describe, it, expect } from "vitest";
import { TILE_SIZE, parseMap } from "@prymoris/shared";
import { WET_WIDTH, caustic, sandShade, sandWetness } from "./beachTexture";
import { TERRAIN_DRAW_COLORS, chunkPainter } from "./terrain";
import { groundPixel } from "./testGround";
import { chunkPixels, hexToRgb, type ChunkPixels } from "./terrainChunks";

const pixel = (c: ChunkPixels, x: number, y: number) => {
  const i = (y * c.width + x) * 4;
  return [c.pixels[i], c.pixels[i + 1], c.pixels[i + 2]];
};
const brightness = (p: number[]) => p[0] + p[1] + p[2];

// A row of water, then 10 rows of sand, then shallow water and ground with the player spawn.
const W = 20;
const rows = ["w".repeat(W), ...Array(10).fill("b".repeat(W)), "c".repeat(W), "g".repeat(W - 1) + "P"];
const map = parseMap(W, rows.length, rows.join(""));
const chunk = chunkPixels(map, 0, 0, chunkPainter);

describe("sand", () => {
  it("is wet (darker) next to the water and dry further away", () => {
    expect(sandWetness(map, 50, TILE_SIZE)).toBeGreaterThan(0.6); // right at the water
    expect(sandWetness(map, 50, 6 * TILE_SIZE)).toBe(0); // in the middle of the sand
    expect(sandWetness(map, 50, TILE_SIZE + WET_WIDTH * 2)).toBe(0);
    // Next to shallow water it is wet too.
    expect(sandWetness(map, 50, 11 * TILE_SIZE - 1)).toBeGreaterThan(0.6);
    let wet = 0;
    let dry = 0;
    for (let x = 0; x < W * TILE_SIZE; x++) {
      wet += brightness(pixel(chunk, x, TILE_SIZE));
      dry += brightness(pixel(chunk, x, 6 * TILE_SIZE));
    }
    expect(wet).toBeLessThan(dry * 0.95);
  });

  it("varies around the sand color", () => {
    const sand = brightness(hexToRgb(TERRAIN_DRAW_COLORS.sand));
    const seen = new Set<number>();
    for (let x = 0; x < W * TILE_SIZE; x++) {
      const b = brightness(pixel(chunk, x, 6 * TILE_SIZE));
      seen.add(b);
      expect(Math.abs(b - sand)).toBeLessThan(sand * 0.35);
    }
    expect(seen.size).toBeGreaterThan(20);
    expect(sandShade(12, 34)).toBe(sandShade(12, 34));
  });
});

describe("shallow water", () => {
  it("is turquoise with brighter light lines, and stays within its tiles", () => {
    let lines = 0;
    for (let x = 0; x < W * TILE_SIZE; x++) {
      for (let y = 11 * TILE_SIZE; y < 12 * TILE_SIZE; y++) {
        const [r, g, b] = pixel(chunk, x, y);
        expect(g).toBeGreaterThan(r); // more green and blue than red
        expect(b).toBeGreaterThan(r);
        if (caustic(x, y) > 0.5) lines++;
      }
    }
    expect(lines).toBeGreaterThan(0);
    expect(pixel(chunk, 5, 12 * TILE_SIZE + 5)).toEqual(groundPixel(5, 12 * TILE_SIZE + 5));
  });

  it("caustics lie in [0, 1]", () => {
    for (let i = 0; i < 300; i++) {
      const c = caustic(i * 3.3, i * 1.9);
      expect(c).toBeGreaterThanOrEqual(0);
      expect(c).toBeLessThanOrEqual(1);
    }
  });
});
