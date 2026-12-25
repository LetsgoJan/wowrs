import { describe, it, expect } from "vitest";
import { TILE_SIZE, parseMap, terrainAt } from "@prymoris/shared";
import {
  MOUNTAIN_SHADOW_OFFSET,
  SNOW_LINE,
  STEEP_SLOPE,
  bareEarth,
  drawSnowyMountains,
  mountainSnow,
  snowShade,
} from "./snowTexture";
import { DETAIL_REACH } from "./rockTexture";
import { TERRAIN_DRAW_COLORS, chunkPainter } from "./terrain";
import { groundPixel } from "./testGround";
import { chunkPixels, hexToRgb, type ChunkPixels } from "./terrainChunks";

const pixel = (c: ChunkPixels, x: number, y: number) => {
  const i = (y * c.width + x) * 4;
  return [c.pixels[i], c.pixels[i + 1], c.pixels[i + 2]];
};
const brightness = (c: ChunkPixels, x: number, y: number) => pixel(c, x, y).reduce((a, b) => a + b, 0);

/** The pixels of tile (tx, ty) of a chunk at the map origin. */
function tilePixels(c: ChunkPixels, tx: number, ty: number): number[][] {
  const out: number[][] = [];
  for (let y = ty * TILE_SIZE; y < (ty + 1) * TILE_SIZE; y++) {
    for (let x = tx * TILE_SIZE; x < (tx + 1) * TILE_SIZE; x++) out.push(pixel(c, x, y));
  }
  return out;
}

describe("snow and snowy ground painters", () => {
  // A row of snow tiles, a row of snowy ground tiles, and ground with the player spawn.
  const W = 30;
  const map = parseMap(W, 3, "n".repeat(W) + "o".repeat(W) + "g".repeat(W - 1) + "P");
  const chunk = chunkPixels(map, 0, 0, chunkPainter);

  it("paint snow almost white, with drifts and glittering crystals", () => {
    const snow = hexToRgb(TERRAIN_DRAW_COLORS.snow);
    const seen = new Set<string>();
    let sparkles = 0;
    for (let tx = 0; tx < W; tx++) {
      for (const p of tilePixels(chunk, tx, 0)) {
        seen.add(p.join());
        if (p.every((v) => v === 255)) sparkles++;
        for (let c = 0; c < 3; c++) expect(p[c]).toBeGreaterThan(snow[c] * 0.85);
      }
    }
    expect(seen.size).toBeGreaterThan(20);
    expect(sparkles).toBeGreaterThan(0);
  });

  it("paint snowy ground darker than snow, with some bare earth showing", () => {
    let snowSum = 0;
    let groundSum = 0;
    let earthy = 0;
    for (let tx = 0; tx < W; tx++) {
      for (const p of tilePixels(chunk, tx, 0)) snowSum += p[0] + p[1] + p[2];
      for (const p of tilePixels(chunk, tx, 1)) {
        groundSum += p[0] + p[1] + p[2];
        if (p[0] - p[2] > 15) earthy++; // brown: more red than blue
      }
    }
    expect(groundSum).toBeLessThan(snowSum);
    expect(earthy).toBeGreaterThan(0);
    expect(earthy).toBeLessThan(W * TILE_SIZE * TILE_SIZE * 0.5);
  });

  it("stay within their own tiles", () => {
    expect(pixel(chunk, 4, 2 * TILE_SIZE + 4)).toEqual(groundPixel(4, 2 * TILE_SIZE + 4));
  });

  it("are deterministic", () => {
    expect(snowShade(123, 456)).toEqual(snowShade(123, 456));
    expect(bareEarth(78, 90)).toBe(bareEarth(78, 90));
    for (let i = 0; i < 200; i++) {
      const e = bareEarth(i * 3.1, i * 1.7);
      expect(e).toBeGreaterThanOrEqual(0);
      expect(e).toBeLessThanOrEqual(1);
    }
  });
});

describe("mountainSnow", () => {
  it("is none low on the mountain or on steep slopes, and full high up on gentle slopes", () => {
    for (let i = 0; i < 100; i++) {
      expect(mountainSnow(i * 7, i * 3, 0)).toBe(0);
      expect(mountainSnow(i * 7, i * 3, SNOW_LINE + 1.5, 0)).toBe(1);
      expect(mountainSnow(i * 7, i * 3, SNOW_LINE + 1.5, STEEP_SLOPE + 0.5)).toBe(0);
    }
  });
});

describe("drawSnowyMountains", () => {
  // 40 x 40 tiles of snowy ground with a mountain of 20 x 20 tiles (tiles 10..29).
  const W = 40;
  let codes = "";
  for (let ty = 0; ty < W; ty++) for (let tx = 0; tx < W; tx++) codes += tx >= 10 && tx < 30 && ty >= 10 && ty < 30 ? "m" : "o";
  const map = parseMap(W, W, codes.slice(0, -1) + "P");
  const isMountain = (tx: number, ty: number) => terrainAt(map, tx, ty) === "snowyMountain";
  const floor = chunkPixels(map, 0, 0, chunkPainter);
  const drawn = { ...floor, pixels: floor.pixels.slice() };
  drawSnowyMountains(map, drawn, 0, 0);

  it("has snow on parts of the inside and bare stone at its foot", () => {
    // Inside, snow (much lighter than the stone) lies on some places, not everywhere.
    let snowy = 0;
    let total = 0;
    for (let y = 14 * TILE_SIZE; y < 26 * TILE_SIZE; y += 2) {
      for (let x = 14 * TILE_SIZE; x < 26 * TILE_SIZE; x += 2) {
        total++;
        if (brightness(drawn, x, y) > 640) snowy++;
      }
    }
    expect(snowy).toBeGreaterThan(0);
    expect(snowy).toBeLessThan(total);
    // On the edge tiles the height is far below the snow line: stone (lit or shaded).
    for (let i = 0; i < 20; i++) expect(brightness(drawn, 10 * TILE_SIZE + 5, (10 + i) * TILE_SIZE + 3)).toBeLessThan(500);
  });

  it("only changes other terrain close to the mountain: edge boulders and the shadow to the lower right", () => {
    for (let y = 0; y < W * TILE_SIZE; y += 3) {
      for (let x = 0; x < W * TILE_SIZE; x += 3) {
        const tx = Math.floor(x / TILE_SIZE);
        const ty = Math.floor(y / TILE_SIZE);
        if (isMountain(tx, ty)) continue;
        const changed = brightness(drawn, x, y) !== brightness(floor, x, y);
        if (!changed) continue;
        const near =
          x >= 10 * TILE_SIZE - DETAIL_REACH && x < 30 * TILE_SIZE + DETAIL_REACH + MOUNTAIN_SHADOW_OFFSET &&
          y >= 10 * TILE_SIZE - DETAIL_REACH && y < 30 * TILE_SIZE + DETAIL_REACH + MOUNTAIN_SHADOW_OFFSET;
        expect(near).toBe(true);
      }
    }
    // The shadow lies to the lower right, right next to the mountain.
    const y = 20 * TILE_SIZE;
    const x = 30 * TILE_SIZE + MOUNTAIN_SHADOW_OFFSET - 1;
    expect(brightness(drawn, x, y + 50)).toBeLessThanOrEqual(brightness(floor, x, y + 50));
  });

  it("looks the same across chunk borders", () => {
    // Draw the same area as two halves with their own origin and compare to the whole.
    const half = (W * TILE_SIZE) / 2;
    for (const [ox, oy] of [[0, 0], [half, 0], [0, half], [half, half]]) {
      const part: ChunkPixels = { width: half, height: half, pixels: new Uint8ClampedArray(half * half * 4) };
      for (let y = 0; y < half; y++) {
        part.pixels.set(floor.pixels.subarray(((oy + y) * floor.width + ox) * 4, ((oy + y) * floor.width + ox + half) * 4), y * half * 4);
      }
      drawSnowyMountains(map, part, ox, oy);
      for (let y = 0; y < half; y += 7) {
        for (let x = 0; x < half; x += 7) expect(pixel(part, x, y)).toEqual(pixel(drawn, ox + x, oy + y));
      }
    }
  });

  it("does nothing to chunks without a mountain nearby", () => {
    const flat = parseMap(70, 1, "o".repeat(69) + "P");
    const c = chunkPixels(flat, 0, 0, chunkPainter);
    const before = c.pixels.slice();
    drawSnowyMountains(flat, c, 0, 0);
    expect(c.pixels).toEqual(before);
  });
});
