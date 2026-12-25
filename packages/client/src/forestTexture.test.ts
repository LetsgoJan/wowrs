import { describe, it, expect } from "vitest";
import { TILE_SIZE, parseMap } from "@prymoris/shared";
import {
  FOREST_FLOOR_NOISE,
  TREE_MAX_RADIUS,
  TREE_MIN_RADIUS,
  TREE_CELL,
  TREE_MAX_CROWN_REACH,
  TREE_SHADOW_OFFSET,
  drawTrees,
  edgeTreeAt,
  treeAt,
  treesNear,
} from "./forestTexture";
import { chunkPainter, TERRAIN_DRAW_COLORS } from "./terrain";
import { groundPixel } from "./testGround";
import { chunkPixels, hexToRgb, type ChunkPixels } from "./terrainChunks";

function pixel(chunk: ChunkPixels, x: number, y: number): number[] {
  const i = (y * chunk.width + x) * 4;
  return [chunk.pixels[i], chunk.pixels[i + 1], chunk.pixels[i + 2]];
}

describe("forest floor", () => {
  // 3 x 1 tiles: forest, ground, the player spawn.
  const map = parseMap(3, 1, "fgP");
  const chunk = chunkPixels(map, 0, 0, chunkPainter);
  const floor = hexToRgb(TERRAIN_DRAW_COLORS.forest);

  it("is the floor color with a small variation", () => {
    const seen = new Set<string>();
    for (let y = 0; y < TILE_SIZE; y++) {
      for (let x = 0; x < TILE_SIZE; x++) {
        const p = pixel(chunk, x, y);
        seen.add(p.join());
        p.forEach((c, i) => expect(Math.abs(c - floor[i])).toBeLessThanOrEqual(floor[i] * 1.5 * FOREST_FLOOR_NOISE + 1));
      }
    }
    expect(seen.size).toBeGreaterThan(5);
  });

  it("is deterministic", () => {
    expect(chunkPixels(map, 0, 0, chunkPainter).pixels).toEqual(chunk.pixels);
  });

  it("leaves other terrain alone", () => {
    expect(pixel(chunk, TILE_SIZE + 3, 4)).toEqual(groundPixel(TILE_SIZE + 3, 4));
  });
});

describe("trees", () => {
  // 40 x 30 tiles of ground with a forest block of 20 x 12 tiles and a forest strip 1 tile wide.
  const W = 40;
  const H = 30;
  const isForestTile = (tx: number, ty: number) => (tx >= 10 && tx < 30 && ty >= 8 && ty < 20) || (ty === 25 && tx >= 5 && tx < 35);
  let codes = "";
  for (let ty = 0; ty < H; ty++) for (let tx = 0; tx < W; tx++) codes += isForestTile(tx, ty) ? "f" : "g";
  const map = parseMap(W, H, codes.slice(0, -1) + "P");

  /** Distance from world point (x, y) to the nearest forest tile. */
  function distanceToForest(x: number, y: number): number {
    let best = Infinity;
    for (let ty = 0; ty < H; ty++) {
      for (let tx = 0; tx < W; tx++) {
        if (!isForestTile(tx, ty)) continue;
        const cx = Math.max(tx * TILE_SIZE, Math.min(x, (tx + 1) * TILE_SIZE));
        const cy = Math.max(ty * TILE_SIZE, Math.min(y, (ty + 1) * TILE_SIZE));
        best = Math.min(best, Math.hypot(cx - x, cy - y));
      }
    }
    return best;
  }

  const trees = treesNear(map, 0, 0, W * TILE_SIZE, H * TILE_SIZE);

  it("stand in the forest and fill it", () => {
    expect(trees.length).toBeGreaterThan(15);
    for (const t of trees) expect(isForestTile(Math.floor(t.x / TILE_SIZE), Math.floor(t.y / TILE_SIZE))).toBe(true);
  });

  it("grow in every cell that has forest, also in a strip 1 tile wide", () => {
    const tilesPerCell = TREE_CELL / TILE_SIZE;
    for (let cy = 0; cy < H / tilesPerCell; cy++) {
      for (let cx = 0; cx < W / tilesPerCell; cx++) {
        let forest = false;
        for (let ty = cy * tilesPerCell; ty < (cy + 1) * tilesPerCell; ty++) {
          for (let tx = cx * tilesPerCell; tx < (cx + 1) * tilesPerCell; tx++) forest ||= isForestTile(tx, ty);
        }
        expect(treeAt(map, cx, cy) !== null).toBe(forest);
      }
    }
    for (const t of trees) {
      expect(t.radius).toBeGreaterThanOrEqual(TREE_MIN_RADIUS);
      expect(t.radius).toBeLessThanOrEqual(TREE_MAX_RADIUS);
    }
  });

  it("are deterministic and drawn top to bottom", () => {
    expect(treesNear(map, 0, 0, W * TILE_SIZE, H * TILE_SIZE)).toEqual(trees);
    for (let i = 1; i < trees.length; i++) expect(trees[i].y).toBeGreaterThanOrEqual(trees[i - 1].y);
    expect(treeAt(map, 12, 4)).toEqual(treeAt(map, 12, 4));
  });

  it("only change pixels near the forest", { timeout: 20_000 }, () => {
    const chunk = chunkPixels(map, 0, 0, chunkPainter);
    const before = chunk.pixels.slice();
    drawTrees(map, chunk, 0, 0);
    let changed = 0;
    let farthest = 0; // checked once at the end: an expect for every pixel is slow
    for (let y = 0; y < chunk.height; y++) {
      for (let x = 0; x < chunk.width; x++) {
        const i = (y * chunk.width + x) * 4;
        if (chunk.pixels[i] === before[i] && chunk.pixels[i + 1] === before[i + 1] && chunk.pixels[i + 2] === before[i + 2]) continue;
        changed++;
        farthest = Math.max(farthest, distanceToForest(x + 0.5, y + 0.5));
      }
    }
    // A crown reaches at most TREE_MAX_CROWN_REACH from its center on the forest; its shadow a little further.
    expect(farthest).toBeLessThanOrEqual(TREE_MAX_CROWN_REACH + TREE_SHADOW_OFFSET * Math.SQRT2 + 1);
    expect(changed).toBeGreaterThan(1000);
  });

  it("look the same across chunk borders", () => {
    const whole = chunkPixels(map, 0, 0, chunkPainter);
    drawTrees(map, whole, 0, 0);
    // A part of the map drawn on its own, with its corner inside the forest block.
    const ox = 150;
    const oy = 100;
    const floor = chunkPixels(map, 0, 0, chunkPainter);
    const part: ChunkPixels = { width: 120, height: 90, pixels: new Uint8ClampedArray(new ArrayBuffer(120 * 90 * 4)) };
    for (let y = 0; y < part.height; y++) {
      const from = ((oy + y) * floor.width + ox) * 4;
      part.pixels.set(floor.pixels.subarray(from, from + part.width * 4), y * part.width * 4);
    }
    drawTrees(map, part, ox, oy);
    for (let y = 0; y < part.height; y++) {
      for (let x = 0; x < part.width; x++) expect(pixel(part, x, y)).toEqual(pixel(whole, ox + x, oy + y));
    }
  });

  it("cover almost all of the forest floor", () => {
    const chunk = chunkPixels(map, 0, 0, chunkPainter);
    const floor = chunk.pixels.slice();
    drawTrees(map, chunk, 0, 0);
    // The whole forest block, its edge included.
    let visible = 0;
    let total = 0;
    for (let y = 8 * TILE_SIZE; y < 20 * TILE_SIZE; y++) {
      for (let x = 10 * TILE_SIZE; x < 30 * TILE_SIZE; x++) {
        const i = (y * chunk.width + x) * 4;
        total++;
        if (chunk.pixels[i + 1] <= floor[i + 1]) visible++; // floor, possibly in shadow
      }
    }
    expect(visible / total).toBeLessThan(0.1);
  });
});

describe("the forest edge", () => {
  // 30 x 30 tiles of ground with a forest block of 10 x 10 tiles in the middle.
  let codes = "";
  for (let ty = 0; ty < 30; ty++) for (let tx = 0; tx < 30; tx++) codes += tx >= 10 && tx < 20 && ty >= 10 && ty < 20 ? "f" : "g";
  const map = parseMap(30, 30, codes.slice(0, -1) + "P");

  it("is hidden under crowns that hang over the ground around the forest", () => {
    const chunk = chunkPixels(map, 0, 0, chunkPainter);
    drawTrees(map, chunk, 0, 0);
    const covered = (x: number, y: number) => {
      const i = (y * chunk.width + x) * 4;
      return chunk.pixels[i + 1] > chunk.pixels[i]; // green, not brown: a crown
    };
    // The ground right next to the forest (2 units wide band around it) is mostly under crowns.
    let band = 0;
    let bandCovered = 0;
    for (let y = 98; y < 202; y++) {
      for (let x = 98; x < 202; x++) {
        if (x >= 100 && x < 200 && y >= 100 && y < 200) continue;
        band++;
        if (covered(x, y)) bandCovered++;
      }
    }
    expect(bandCovered / band).toBeGreaterThan(0.9);
  });
});

describe("edgeTreeAt", () => {
  // 5 x 4 tiles: forest with ground on the left column and the bottom row.
  const map = parseMap(5, 4, "gffff" + "gffff" + "gffff" + "ggggP");

  it("gives forest tiles at the edge an extra tree, shifted towards the open side", () => {
    const left = edgeTreeAt(map, 1, 1)!; // ground to the left
    expect(left.x).toBeLessThan(1.5 * TILE_SIZE);
    expect(Math.floor(left.x / TILE_SIZE)).toBe(1);
    const corner = edgeTreeAt(map, 1, 2)!; // ground to the left and below
    expect(corner.x).toBeLessThan(1.5 * TILE_SIZE);
    expect(corner.y).toBeGreaterThan(2.5 * TILE_SIZE);
    expect(Math.floor(corner.y / TILE_SIZE)).toBe(2);
  });

  it("gives no extra tree inside the forest or outside it", () => {
    expect(edgeTreeAt(map, 3, 1)).toBeNull();
    expect(edgeTreeAt(map, 0, 1)).toBeNull();
  });
});
