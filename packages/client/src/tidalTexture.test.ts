import { describe, expect, it } from "vitest";
import { TILE_SIZE, parseMap } from "@prymoris/shared";
import { isCut } from "./grainTexture";
import { chunkPainter } from "./terrain";
import { chunkPixels, type ChunkPixels } from "./terrainChunks";
import { creekDistance, drawMarshPlants, marshPlantAt } from "./tidalTexture";

// Salt marsh, then mudflat, then grain, then ground with the player spawn.
const W = 40;
const ROWS = 12;
const map = parseMap(W, 37, "Д".repeat(W * ROWS) + "Б".repeat(W * ROWS) + "З".repeat(W * ROWS) + "g".repeat(W - 1) + "P");
const pixel = (c: ChunkPixels, x: number, y: number) => Array.from(c.pixels.slice((y * c.width + x) * 4, (y * c.width + x) * 4 + 3));
const chunk = chunkPixels(map, 0, 0, chunkPainter);
/** Every pixel of one of the three bands. */
const band = (n: number) => {
  const out: { x: number; y: number; color: number[] }[] = [];
  for (let y = n * ROWS * TILE_SIZE; y < (n + 1) * ROWS * TILE_SIZE; y++) for (let x = 0; x < W * TILE_SIZE; x++) out.push({ x, y, color: pixel(chunk, x, y) });
  return out;
};
const meanOf = (colors: number[][]) => [0, 1, 2].map((i) => colors.reduce((sum, c) => sum + c[i], 0) / colors.length);

describe("salt marsh and mudflat", () => {
  it.each([["salt marsh", 0], ["mudflat", 1]] as const)("the %s has narrow creeks of water", (_name, n) => {
    const pixels = band(n);
    const water = pixels.filter((p) => creekDistance(p.x, p.y) < 0.05);
    expect(water.length / pixels.length).toBeGreaterThan(0.03);
    expect(water.length / pixels.length).toBeLessThan(0.3);
    const [red, , blue] = meanOf(water.map((p) => p.color));
    expect(blue).toBeGreaterThan(red);
  });

  it("the mud is brown", () => {
    const [red, green, blue] = meanOf(band(1).filter((p) => creekDistance(p.x, p.y) > 0.1).map((p) => p.color));
    expect(red).toBeGreaterThan(green);
    expect(green).toBeGreaterThan(blue);
  });

  it("plants grow on the marsh only, and not in the creeks", () => {
    const plants = Array.from({ length: 70 * 70 }, (_, i) => marshPlantAt(map, i % 70, Math.floor(i / 70))).filter((p) => p !== null);
    expect(plants.length).toBeGreaterThan(300);
    for (const { x, y } of plants) {
      expect(y).toBeLessThan(ROWS * TILE_SIZE);
      expect(creekDistance(x, y)).toBeGreaterThan(0.12);
    }
  });

  it("the plants are the same whichever chunk they are drawn in", () => {
    const blank = (): ChunkPixels => ({ width: 160, height: 120, pixels: new Uint8ClampedArray(new ArrayBuffer(160 * 120 * 4)).fill(200) });
    const [left, right] = [blank(), blank()];
    drawMarshPlants(map, left, 0, 20);
    drawMarshPlants(map, right, 70, 20);
    let same = true;
    for (let y = 0; y < 120; y++) for (let x = 70; x < 160; x++) same &&= pixel(right, x - 70, y).join() === pixel(left, x, y).join();
    expect(same).toBe(true);
  });
});

describe("grain field", () => {
  it("is golden, with rows that differ in brightness", () => {
    const standing = band(2).filter((p) => !isCut(p.x, p.y)).map((p) => p.color);
    const [red, green, blue] = meanOf(standing);
    expect(red).toBeGreaterThan(green);
    expect(green).toBeGreaterThan(blue * 1.5);
    const reds = standing.map((c) => c[0]).sort((a, b) => a - b);
    expect(reds[Math.floor(reds.length * 0.9)] - reds[Math.floor(reds.length * 0.1)]).toBeGreaterThan(30);
  });

  it("is partly cut", () => {
    let cut = 0;
    for (let y = 0; y < 100; y++) for (let x = 0; x < 100; x++) if (isCut(x * 20, y * 20)) cut++;
    expect(cut).toBeGreaterThan(300);
    expect(cut).toBeLessThan(5000);
  });
});
