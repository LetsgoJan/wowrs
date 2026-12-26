import { describe, expect, it } from "vitest";
import { BLOCKING_TERRAINS, TILE_SIZE, parseMap, terrainAt } from "@prymoris/shared";
import { chunkPainter } from "./terrain";
import { chunkPixels, type ChunkPixels } from "./terrainChunks";
import { drawFloorPlants, floorPlantAt } from "./woodFloorTexture";
import { WOODS, ancientTreeAt, drawWoods, woodTreeAt } from "./woodTexture";

const SIDE = 40;
/** A square of ground with a block of one terrain in the middle. */
const block = (code: string) => {
  let codes = "";
  for (let y = 0; y < SIDE; y++) for (let x = 0; x < SIDE; x++) codes += x >= 8 && x < 32 && y >= 8 && y < 32 ? code : "g";
  return parseMap(SIDE, SIDE, `${codes.slice(0, -1)}P`);
};
const CODES = { birchWood: "И", pineWood: "Л", ancientWood: "Ц", charredWood: "Ф", swampWood: "Ы", thornScrub: "Џ", snowyPineWood: "Қ" } as const;
const blank = (width: number, height: number): ChunkPixels => ({ width, height, pixels: new Uint8ClampedArray(new ArrayBuffer(width * height * 4)).fill(200) });

describe("the woods of Eldergrove", () => {
  it("block, and their floors do not", () => {
    for (const wood of WOODS) expect(BLOCKING_TERRAINS.has(wood), wood).toBe(true);
    for (const floor of ["moss", "fernField", "ashGround", "reedBed", "duckweed", "tallGrass", "drySteppe", "flowerMeadow", "cinderField", "sulfurGround", "lavaCrust", "obsidianField", "tundra", "screeSlope", "mountainMeadow"] as const) expect(BLOCKING_TERRAINS.has(floor), floor).toBe(false);
  });

  it.each(WOODS)("%s: trees stand in it, all over it, and cover its edge", (wood) => {
    const map = block(CODES[wood]);
    const cell = wood === "charredWood" || wood === "swampWood" ? 3 : 2;
    for (let cy = 0; cy * cell < SIDE; cy++) {
      for (let cx = 0; cx * cell < SIDE; cx++) {
        let some = false;
        for (let y = cy * cell; y < (cy + 1) * cell; y++) for (let x = cx * cell; x < (cx + 1) * cell; x++) some ||= terrainAt(map, x, y) === wood;
        const tree = woodTreeAt(map, wood, cx, cy);
        expect(tree !== null).toBe(some);
        if (tree) expect(terrainAt(map, Math.floor(tree.x / TILE_SIZE), Math.floor(tree.y / TILE_SIZE))).toBe(wood);
      }
    }
    // The trees change most of what is in the wood, and nothing that is far from it.
    const chunk = chunkPixels(map, 0, 0, chunkPainter);
    const before = chunk.pixels.slice();
    drawWoods(map, chunk, 0, 0);
    let covered = 0;
    let far = 0;
    for (let y = 0; y < SIDE * TILE_SIZE; y++) {
      for (let x = 0; x < SIDE * TILE_SIZE; x++) {
        const i = (y * chunk.width + x) * 4;
        if (before[i] === chunk.pixels[i] && before[i + 1] === chunk.pixels[i + 1] && before[i + 2] === chunk.pixels[i + 2]) continue;
        const out = Math.max(80 - x, x - 319, 80 - y, y - 319);
        if (out <= 0) covered++;
        else if (out > 45) far++;
      }
    }
    expect(covered / 240 ** 2).toBeGreaterThan(wood === "charredWood" ? 0.6 : wood === "swampWood" ? 0.85 : 0.9);
    expect(far).toBe(0);
  });

  it("ancient trees only stand where their crown has room", () => {
    const map = block("Ц");
    const trees = Array.from({ length: 64 }, (_, i) => ancientTreeAt(map, i % 8, Math.floor(i / 8))).filter((t) => t !== null);
    expect(trees.length).toBeGreaterThan(8);
    expect(new Set(trees.map((t) => t.size)).size).toBeGreaterThan(1);
    for (const t of trees) for (const d of [-10, 10]) expect(terrainAt(map, Math.floor((t.x + d) / TILE_SIZE), Math.floor((t.y + d) / TILE_SIZE))).toBe("ancientWood");
  });
});

describe("the floors of the woods", () => {
  it("ferns only grow in a field of ferns", () => {
    const map = block("Э");
    const ferns = Array.from({ length: 34 * 34 }, (_, i) => floorPlantAt(map, "fern", i % 34, Math.floor(i / 34))).filter((p) => p !== null);
    expect(ferns.length).toBeGreaterThan(250);
    for (const { x, y } of ferns) expect(terrainAt(map, Math.floor(x / TILE_SIZE), Math.floor(y / TILE_SIZE))).toBe("fernField");
  });
});

describe("the floors of the marsh", () => {
  it("reeds stand all over their bed, lily pads only here and there on the water", () => {
    const count = (code: string, plant: "reeds" | "lilies", cells: number) => {
      const map = block(code);
      const plants = Array.from({ length: cells * cells }, (_, i) => floorPlantAt(map, plant, i % cells, Math.floor(i / cells))).filter((p) => p !== null);
      for (const { x, y } of plants) expect(terrainAt(map, Math.floor(x / TILE_SIZE), Math.floor(y / TILE_SIZE))).toBe(plant === "reeds" ? "reedBed" : "duckweed");
      return plants.length;
    };
    expect(count("Ь", "reeds", 45)).toBeGreaterThan(550);
    expect(count("Є", "lilies", 19)).toBeGreaterThan(3);
    expect(count("Є", "lilies", 19)).toBeLessThan(60);
  });
});

describe("the floors of the Great Plain", () => {
  it("tall grass grows all over its floor and bends with the wind; flowers of more than one kind stand in a meadow", () => {
    const plantsOf = (code: string, plant: "tallGrass" | "flower", cells: number) => {
      const map = block(code);
      const plants = Array.from({ length: cells * cells }, (_, i) => floorPlantAt(map, plant, i % cells, Math.floor(i / cells))).filter((p) => p !== null);
      for (const { x, y } of plants) expect(terrainAt(map, Math.floor(x / TILE_SIZE), Math.floor(y / TILE_SIZE))).toBe(plant === "tallGrass" ? "tallGrass" : "flowerMeadow");
      return plants;
    };
    const grass = plantsOf("Ґ", "tallGrass", 58);
    expect(grass.length).toBeGreaterThan(1000);
    expect(new Set(grass.map((p) => p.kind)).size).toBeGreaterThan(2);
    const flowers = plantsOf("Ў", "flower", 67);
    expect(flowers.length).toBeGreaterThan(400);
    expect(new Set(flowers.map((p) => p.kind)).size).toBeGreaterThan(1);
  });
});

describe("chunks", () => {
  it.each([["birch wood", "И"], ["ancient wood", "Ц"], ["charred wood", "Ф"], ["ferns", "Э"], ["ash", "Ъ"], ["swamp wood", "Ы"], ["reeds", "Ь"], ["duckweed", "Є"], ["thorn scrub", "Џ"], ["tall grass", "Ґ"], ["steppe", "Ї"], ["flowers", "Ў"], ["snowy pines", "Қ"], ["tundra", "Њ"], ["mountain meadow", "Ғ"]])("%s looks the same whichever chunk it is drawn in", (_name, code) => {
    const map = block(code);
    const whole = blank(400, 400);
    const part = blank(130, 90);
    for (const [chunk, x, y] of [[whole, 0, 0], [part, 170, 60]] as const) {
      drawFloorPlants(map, chunk, x, y);
      drawWoods(map, chunk, x, y);
    }
    const different: number[] = [];
    for (let y = 0; y < part.height; y++) for (let x = 0; x < part.width * 4; x++) if (part.pixels[y * part.width * 4 + x] !== whole.pixels[(60 + y) * 1600 + 680 + x]) different.push(x);
    expect(different).toEqual([]);
  });
});
