import { describe, expect, it } from "vitest";
import { TILE_SIZE, parseMap } from "@prymoris/shared";
import { cliffBoulderAt, drawChalkCliffs } from "./chalkTexture";
import { drawDuneGrass, duneShade, marramAt } from "./coastTexture";
import { chunkPainter } from "./terrain";
import { chunkPixels, type ChunkPixels } from "./terrainChunks";

const pixel = (c: ChunkPixels, x: number, y: number) => Array.from(c.pixels.slice((y * c.width + x) * 4, (y * c.width + x) * 4 + 3));
const brightness = (p: number[]) => p[0] + p[1] + p[2];
/** The mean brightness of a row of pixels. */
const rowBrightness = (c: ChunkPixels, y: number) => {
  let sum = 0;
  for (let x = 0; x < c.width; x++) sum += brightness(pixel(c, x, y));
  return sum / c.width;
};
const W = 30;
const mapOf = (...rows: string[]) => parseMap(W, rows.length + 1, [...rows.map((code) => code.repeat(W)), "g".repeat(W - 1) + "P"].join(""));
const times = (n: number, code: string) => Array<string>(n).fill(code);

describe("dunes", () => {
  const map = mapOf(...times(6, "a"), ...times(12, "Ж"));

  it("are hills: some of it is lighter and some darker, but never much", () => {
    const shades = Array.from({ length: 900 }, (_, i) => duneShade((i % 30) * 9, Math.floor(i / 30) * 9));
    expect(Math.max(...shades)).toBeGreaterThan(1.08);
    expect(Math.min(...shades)).toBeLessThan(0.92);
    for (const s of shades) expect(Math.abs(s - 1)).toBeLessThan(0.2);
  });

  it("have marram grass in patches, that stays on the dunes", () => {
    let tufts = 0;
    for (let y = 0; y < 60; y++) for (let x = 0; x < 60; x++) if (marramAt(map, x, y)) tufts++;
    expect(tufts).toBeGreaterThan(200);
    expect(tufts).toBeLessThan(60 * 24);
    const before = chunkPixels(map, 0, 0, chunkPainter);
    const after = { ...before, pixels: before.pixels.slice() };
    drawDuneGrass(map, after, 0, 0);
    expect(after.pixels).not.toEqual(before.pixels);
    const grass = 6 * TILE_SIZE * before.width * 4;
    expect(after.pixels.slice(0, grass)).toEqual(before.pixels.slice(0, grass));
  });
});

describe("shingle", () => {
  it("has pebbles with dark gaps, and is darker (wet) at the water", () => {
    const chunk = chunkPixels(mapOf("w", ...times(10, "Ш")), 0, 0, chunkPainter);
    const dry = Array.from({ length: W * TILE_SIZE }, (_, x) => brightness(pixel(chunk, x, 65)));
    expect(Math.min(...dry)).toBeLessThan(280);
    expect(Math.max(...dry)).toBeGreaterThan(450);
    expect(rowBrightness(chunk, TILE_SIZE + 1)).toBeLessThan(rowBrightness(chunk, 65) * 0.85);
  });
});

describe("chalk cliffs", () => {
  // From the top: grass, the cliff and the beach.
  const map = mapOf(...times(5, "a"), ...times(5, "Щ"), ...times(8, "b"));
  const flat = chunkPixels(map, 0, 0, chunkPainter);
  const drawn = { ...flat, pixels: flat.pixels.slice() };
  drawChalkCliffs(map, drawn, 0, 0);

  it("have an edge of grass at the top and a shadow on the beach, and leave the land above alone", () => {
    const [r, g, b] = pixel(drawn, 100, 5 * TILE_SIZE);
    expect(g).toBeGreaterThan(r);
    expect(g).toBeGreaterThan(b);
    expect(rowBrightness(drawn, 7 * TILE_SIZE)).toBeGreaterThan(550);
    expect(rowBrightness(drawn, 10 * TILE_SIZE + 5)).toBeLessThan(rowBrightness(flat, 10 * TILE_SIZE + 5) * 0.85);
    const land = 5 * TILE_SIZE * flat.width * 4;
    expect(drawn.pixels.slice(0, land)).toEqual(flat.pixels.slice(0, land));
  });

  it("have boulders at their foot only", () => {
    const rows = [5, 6, 7, 8, 9].map((y) => Array.from({ length: W }, (_, x) => cliffBoulderAt(map, x, y)).filter(Boolean).length);
    expect(rows.slice(0, 4)).toEqual([0, 0, 0, 0]);
    expect(rows[4]).toBeGreaterThan(5);
  });

  it("are the same whichever chunk they are drawn in", () => {
    const blank = (): ChunkPixels => ({ width: 160, height: 180, pixels: new Uint8ClampedArray(new ArrayBuffer(160 * 180 * 4)).fill(200) });
    const [left, right] = [blank(), blank()];
    drawChalkCliffs(map, left, 0, 0);
    drawChalkCliffs(map, right, 70, 0);
    for (let y = 0; y < 180; y += 3) for (let x = 70; x < 160; x += 3) expect([x, y, pixel(right, x - 70, y)]).toEqual([x, y, pixel(left, x, y)]);
  });
});
