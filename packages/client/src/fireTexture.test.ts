import { describe, expect, it } from "vitest";
import { BLOCKING_TERRAINS, TILE_SIZE, parseMap } from "@prymoris/shared";
import { COLUMN_MAX, VENT_CELL, VENT_SEED, drawBasalt } from "./fireTexture";
import { hash2 } from "./grassTexture";
import { chunkPainter } from "./terrain";
import { chunkPixels, type ChunkPixels } from "./terrainChunks";
import { drawFloorPlants, floorPlantAt } from "./woodFloorTexture";

const SIDE = 40;
/** A square of hot floor with a block of one terrain in the middle (tiles 8 to 31). */
const block = (code: string) => {
  let codes = "";
  for (let y = 0; y < SIDE; y++) for (let x = 0; x < SIDE; x++) codes += x >= 8 && x < 32 && y >= 8 && y < 32 ? code : "h";
  return parseMap(SIDE, SIDE, `${codes.slice(0, -1)}P`);
};
const blank = (width: number, height: number): ChunkPixels => ({ width, height, pixels: new Uint8ClampedArray(new ArrayBuffer(width * height * 4)).fill(200) });

describe("the land of the Fire Lands and the Lava Lands", () => {
  it("only the basalt columns block", () => {
    expect(BLOCKING_TERRAINS.has("basaltColumns")).toBe(true);
    for (const floor of ["cinderField", "sulfurGround", "lavaCrust", "obsidianField"] as const) expect(BLOCKING_TERRAINS.has(floor), floor).toBe(false);
  });

  it("basalt columns fill their terrain, and hang only a little over the floor around it", () => {
    const map = block("Ђ");
    const chunk = chunkPixels(map, 0, 0, chunkPainter);
    const before = chunk.pixels.slice();
    drawBasalt(map, chunk, 0, 0);
    let covered = 0;
    let far = 0;
    for (let y = 0; y < SIDE * TILE_SIZE; y++) {
      for (let x = 0; x < SIDE * TILE_SIZE; x++) {
        const i = (y * chunk.width + x) * 4;
        if (before[i] === chunk.pixels[i] && before[i + 1] === chunk.pixels[i + 1] && before[i + 2] === chunk.pixels[i + 2]) continue;
        const out = Math.max(80 - x, x - 319, 80 - y, y - 319);
        if (out <= 0) covered++;
        else if (out > COLUMN_MAX) far++;
      }
    }
    expect(covered / 240 ** 2).toBeGreaterThan(0.93);
    expect(far).toBe(0);
  });

  it("steam rises from the vents in the sulfur", () => {
    const map = block("Ћ");
    let plumes = 0;
    for (let cy = 0; cy < 5; cy++) {
      for (let cx = 0; cx < 5; cx++) {
        const plume = floorPlantAt(map, "steam", cx, cy);
        if (!plume) continue;
        plumes++;
        expect(Math.abs(plume.x - (cx + hash2(cx, cy, VENT_SEED)) * VENT_CELL)).toBeLessThan(1);
        expect(Math.abs(plume.y - (cy + hash2(cx, cy, VENT_SEED + 1)) * VENT_CELL)).toBeLessThan(1);
      }
    }
    expect(plumes).toBeGreaterThan(1);
  });

  it.each([["basalt", "Ђ"], ["cinders", "Ѓ"], ["sulfur", "Ћ"], ["crust", "Ќ"], ["obsidian", "Љ"]])("%s looks the same whichever chunk it is drawn in", (_name, code) => {
    const map = block(code);
    const whole = blank(400, 400);
    const part = blank(130, 90);
    for (const [chunk, x, y] of [[whole, 0, 0], [part, 170, 60]] as const) {
      drawFloorPlants(map, chunk, x, y);
      drawBasalt(map, chunk, x, y);
    }
    let different = 0;
    for (let y = 0; y < part.height; y++) for (let x = 0; x < part.width * 4; x++) if (part.pixels[y * part.width * 4 + x] !== whole.pixels[(60 + y) * 1600 + 680 + x]) different++;
    expect(different).toBe(0);
  });
});
