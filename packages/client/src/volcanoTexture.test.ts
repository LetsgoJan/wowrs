import { describe, it, expect } from "vitest";
import { TILE_SIZE, parseMap, terrainAt } from "@prymoris/shared";
import { DETAIL_REACH } from "./rockTexture";
import { TERRAIN_DRAW_COLORS, chunkPainter } from "./terrain";
import { chunkPixels, hexToRgb, type ChunkPixels } from "./terrainChunks";
import { crackGlow, drawVolcanoes, volcanoAsh, volcanoVein } from "./volcanoTexture";

const pixel = (c: ChunkPixels, x: number, y: number) => {
  const i = (y * c.width + x) * 4;
  return [c.pixels[i], c.pixels[i + 1], c.pixels[i + 2]];
};
const brightness = (p: number[]) => p[0] + p[1] + p[2];

/** All pixels of row `row` of tiles (W tiles wide) of a chunk at the map origin. */
function rowPixels(c: ChunkPixels, row: number, w: number): number[][] {
  const out: number[][] = [];
  for (let y = row * TILE_SIZE; y < (row + 1) * TILE_SIZE; y++) for (let x = 0; x < w * TILE_SIZE; x++) out.push(pixel(c, x, y));
  return out;
}
const average = (ps: number[][]) => ps.reduce((s, p) => s + brightness(p), 0) / ps.length;

describe("flat volcanic terrain and ground", () => {
  // Rows of ground, hot floor, super hot floor and lava; the player spawn at the end.
  const W = 30;
  const rows = ["g".repeat(W), "h".repeat(W), "H".repeat(W), "L".repeat(W), "g".repeat(W - 1) + "P"];
  const map = parseMap(W, rows.length, rows.join(""));
  const chunk = chunkPixels(map, 0, 0, chunkPainter);

  it("paints the ground with variation around its color", () => {
    const ground = brightness(hexToRgb(TERRAIN_DRAW_COLORS.ground));
    const ps = rowPixels(chunk, 0, W);
    expect(new Set(ps.map((p) => p.join())).size).toBeGreaterThan(20);
    expect(Math.abs(average(ps) - ground)).toBeLessThan(ground * 0.05);
  });

  it("makes the super hot floor glow much more than the hot floor", () => {
    const red = (ps: number[][]) => ps.filter((p) => p[0] > 200).length;
    expect(red(rowPixels(chunk, 2, W))).toBeGreaterThan(red(rowPixels(chunk, 1, W)) + 50);
    expect(average(rowPixels(chunk, 2, W))).toBeGreaterThan(average(rowPixels(chunk, 1, W)));
  });

  it("paints lava bright, with some dark crust", () => {
    const lava = rowPixels(chunk, 3, W);
    expect(average(lava)).toBeGreaterThan(average(rowPixels(chunk, 2, W)) * 2);
    for (const p of lava) expect(p[0]).toBeGreaterThanOrEqual(p[2]); // warm colors only
  });

  it("crack glow, ash and veins lie in [0, 1]", () => {
    for (let i = 0; i < 300; i++) {
      for (const v of [crackGlow(i * 3.1, i * 1.7, 0.1), volcanoAsh(i * 3.1, i * 1.7, i / 30), volcanoVein(i * 7.3, i * 2.9)]) {
        expect(v).toBeGreaterThanOrEqual(0);
        expect(v).toBeLessThanOrEqual(1);
      }
    }
  });
});

describe("drawVolcanoes", () => {
  // 40 x 40 tiles of hot floor with an inactive volcano (tiles 5..19) and an active one (21..35).
  const W = 40;
  let codes = "";
  for (let ty = 0; ty < W; ty++) {
    for (let tx = 0; tx < W; tx++) {
      const inside = ty >= 10 && ty < 30;
      codes += inside && tx >= 5 && tx < 20 ? "v" : inside && tx >= 21 && tx < 36 ? "V" : "h";
    }
  }
  const map = parseMap(W, W, codes.slice(0, -1) + "P");
  const floor = chunkPixels(map, 0, 0, chunkPainter);
  const drawn = { ...floor, pixels: floor.pixels.slice() };
  drawVolcanoes(map, drawn, 0, 0);

  it("lights the volcanoes: slopes facing the upper left lighter than those facing the lower right", () => {
    for (const x0 of [5, 21]) {
      const upperLeft = brightness(pixel(drawn, (x0 + 7) * TILE_SIZE, 11 * TILE_SIZE + 5));
      const lowerRight = brightness(pixel(drawn, (x0 + 7) * TILE_SIZE, 28 * TILE_SIZE + 5));
      expect(upperLeft).toBeGreaterThan(lowerRight);
    }
  });

  it("only changes other terrain close to the volcanoes", () => {
    for (let y = 0; y < W * TILE_SIZE; y += 3) {
      for (let x = 0; x < W * TILE_SIZE; x += 3) {
        const t = terrainAt(map, Math.floor(x / TILE_SIZE), Math.floor(y / TILE_SIZE));
        if (t !== "hotFloor" || brightness(pixel(drawn, x, y)) === brightness(pixel(floor, x, y))) continue;
        const near = x >= 5 * TILE_SIZE - DETAIL_REACH && x < 36 * TILE_SIZE + DETAIL_REACH + 7 &&
          y >= 10 * TILE_SIZE - DETAIL_REACH && y < 30 * TILE_SIZE + DETAIL_REACH + 7;
        expect(near).toBe(true);
      }
    }
  });

  it("looks the same across chunk borders", () => {
    const half = (W * TILE_SIZE) / 2;
    for (const [ox, oy] of [[0, 0], [half, 0], [0, half], [half, half]]) {
      const part: ChunkPixels = { width: half, height: half, pixels: new Uint8ClampedArray(half * half * 4) };
      for (let y = 0; y < half; y++) {
        part.pixels.set(floor.pixels.subarray(((oy + y) * floor.width + ox) * 4, ((oy + y) * floor.width + ox + half) * 4), y * half * 4);
      }
      drawVolcanoes(map, part, ox, oy);
      for (let y = 0; y < half; y += 7) for (let x = 0; x < half; x += 7) expect(pixel(part, x, y)).toEqual(pixel(drawn, ox + x, oy + y));
    }
  });
});
