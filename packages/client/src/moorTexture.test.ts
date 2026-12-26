import { describe, expect, it } from "vitest";
import { TILE_SIZE, parseMap } from "@prymoris/shared";
import { cottonGrassAt, drawMoorPlants, heatherAt, isPool } from "./moorTexture";
import { chunkPainter } from "./terrain";
import { chunkPixels, type ChunkPixels } from "./terrainChunks";

// Heath, then bog, then ground with the player spawn.
const W = 40;
const HEATH_ROWS = 12;
const map = parseMap(W, 25, "Ю".repeat(W * HEATH_ROWS) + "Я".repeat(W * 12) + "g".repeat(W - 1) + "P");
const pixel = (c: ChunkPixels, x: number, y: number) => Array.from(c.pixels.slice((y * c.width + x) * 4, (y * c.width + x) * 4 + 3));
const cells = <T>(at: (x: number, y: number) => T | null) => Array.from({ length: 50 * 50 }, (_, i) => at(i % 50, Math.floor(i / 50))).filter((v) => v !== null);

describe("heath", () => {
  it("is covered with heather, that has bare places and stands on the heath only", () => {
    const bushes = cells((x, y) => heatherAt(map, x, y));
    const all = Math.floor((W * TILE_SIZE) / 9) * Math.floor((HEATH_ROWS * TILE_SIZE) / 9);
    expect(bushes.length).toBeGreaterThan(all * 0.4);
    expect(bushes.length).toBeLessThan(all);
    for (const b of bushes) expect(b!.y).toBeLessThan(HEATH_ROWS * TILE_SIZE);
  });

  it("is a muted purple-brown: warmer than grass, but never bright", () => {
    const chunk = chunkPixels(map, 0, 0, chunkPainter);
    drawMoorPlants(map, chunk, 0, 0);
    const mean = [0, 0, 0];
    for (let y = 0; y < HEATH_ROWS * TILE_SIZE; y++) for (let x = 0; x < W * TILE_SIZE; x++) pixel(chunk, x, y).forEach((v, k) => (mean[k] += v));
    expect(mean[0]).toBeGreaterThan(mean[1]);
    expect(Math.max(...mean)).toBeLessThan(Math.min(...mean) * 1.5);
  });
});

describe("bog", () => {
  it("has black pools in the peat, and cotton grass that does not stand in them", () => {
    const chunk = chunkPixels(map, 0, 0, chunkPainter);
    let pools = 0;
    for (let y = HEATH_ROWS * TILE_SIZE; y < 24 * TILE_SIZE; y++) {
      for (let x = 0; x < W * TILE_SIZE; x++) {
        if (!isPool(x, y)) continue;
        pools++;
        expect(Math.max(...pixel(chunk, x, y))).toBeLessThan(100);
      }
    }
    const part = pools / (W * 12 * TILE_SIZE * TILE_SIZE);
    expect(part).toBeGreaterThan(0.05);
    expect(part).toBeLessThan(0.5);
    const clumps = cells((x, y) => cottonGrassAt(map, x, y));
    expect(clumps.length).toBeGreaterThan(30);
    for (const { x, y } of clumps as { x: number; y: number }[]) expect(isPool(x, y)).toBe(false);
  });

  it("is the same whichever chunk it is drawn in, like the heath", () => {
    const blank = (): ChunkPixels => ({ width: 160, height: 200, pixels: new Uint8ClampedArray(new ArrayBuffer(160 * 200 * 4)).fill(200) });
    const [left, right] = [blank(), blank()];
    drawMoorPlants(map, left, 0, 20);
    drawMoorPlants(map, right, 70, 20);
    for (let y = 0; y < 200; y += 3) for (let x = 70; x < 160; x += 3) expect([x, y, pixel(right, x - 70, y)]).toEqual([x, y, pixel(left, x, y)]);
  });
});
