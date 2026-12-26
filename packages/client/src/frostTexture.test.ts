import { describe, expect, it } from "vitest";
import { BLOCKING_TERRAINS, TILE_SIZE, parseMap } from "@prymoris/shared";
import { drawIcefallRelief, drawIcefallShadow, tundraIsBare } from "./frostTexture";
import { chunkPainter } from "./terrain";
import { chunkPixels, type ChunkPixels } from "./terrainChunks";
import { floorPlantAt } from "./woodFloorTexture";

const SIDE = 40;
/** A square of snowy ground with a block of one terrain in the middle (tiles 8 to 31). */
const block = (code: string) => {
  let codes = "";
  for (let y = 0; y < SIDE; y++) for (let x = 0; x < SIDE; x++) codes += x >= 8 && x < 32 && y >= 8 && y < 32 ? code : "o";
  return parseMap(SIDE, SIDE, `${codes.slice(0, -1)}P`);
};
const blank = (width: number, height: number): ChunkPixels => ({ width, height, pixels: new Uint8ClampedArray(new ArrayBuffer(width * height * 4)).fill(200) });

describe("the land of Frostpeak", () => {
  it("the icefall and the snowy pines block, the tundra does not", () => {
    expect(BLOCKING_TERRAINS.has("icefall")).toBe(true);
    expect(BLOCKING_TERRAINS.has("snowyPineWood")).toBe(true);
    expect(BLOCKING_TERRAINS.has("tundra")).toBe(false);
  });

  it("the icefall stays within its tiles, but for its shadow to the lower right", () => {
    const map = block("Җ");
    const chunk = chunkPixels(map, 0, 0, chunkPainter);
    const before = chunk.pixels.slice();
    drawIcefallRelief(map, chunk, 0, 0);
    drawIcefallShadow(map, chunk, 0, 0);
    const changed = (x: number, y: number) => [0, 1, 2].some((c) => before[(y * chunk.width + x) * 4 + c] !== chunk.pixels[(y * chunk.width + x) * 4 + c]);
    const count = (left: number, top: number, right: number, bottom: number) => {
      let n = 0;
      for (let y = top; y < bottom; y++) for (let x = left; x < right; x++) if (changed(x, y)) n++;
      return n;
    };
    const [start, end] = [8 * TILE_SIZE, 32 * TILE_SIZE];
    expect(count(start, start, end, end)).toBeGreaterThan(10000);
    expect(count(0, 0, SIDE * TILE_SIZE, start - TILE_SIZE)).toBe(0);
    expect(count(end, start + TILE_SIZE, end + TILE_SIZE, end)).toBeGreaterThan(1000);
    expect(count(end + TILE_SIZE, 0, SIDE * TILE_SIZE, SIDE * TILE_SIZE)).toBe(0);
  });

  it("the icefall looks the same whichever chunk it is drawn in", () => {
    const map = block("Җ");
    const whole = blank(400, 400);
    const part = blank(130, 90);
    for (const [chunk, x, y] of [[whole, 0, 0], [part, 240, 260]] as const) {
      drawIcefallRelief(map, chunk, x, y);
      drawIcefallShadow(map, chunk, x, y);
    }
    let different = 0;
    for (let y = 0; y < part.height; y++) for (let x = 0; x < part.width * 4; x++) if (part.pixels[y * part.width * 4 + x] !== whole.pixels[(260 + y) * 1600 + 960 + x]) different++;
    expect(different).toBe(0);
  });

  it("stones and berries of the tundra do not lie in its old snow", () => {
    const map = block("Њ");
    let found = 0;
    for (const plant of ["tundraStone", "tundraBerry"] as const) {
      for (let cy = 0; cy < 40; cy++) {
        for (let cx = 0; cx < 40; cx++) {
          const at = floorPlantAt(map, plant, cx, cy);
          if (!at) continue;
          found++;
          expect(tundraIsBare(at.x, at.y)).toBe(true);
        }
      }
    }
    expect(found).toBeGreaterThan(20);
  });
});
