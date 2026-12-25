import { describe, it, expect } from "vitest";
import { TILE_SIZE, parseMap, terrainAt } from "@prymoris/shared";
import {
  BOULDER_MAX_RADIUS,
  ROCK_RELIEF_TILES,
  ROCK_SHADOW_OFFSET,
  crackAt,
  drawRockDetails,
  drawRockRelief,
  edgeBoulderAt,
  innerBoulderAt,
  rockDepth,
  valueNoise,
} from "./rockTexture";
import { TERRAIN_DRAW_COLORS, chunkPainter } from "./terrain";
import { chunkPixels, hexToRgb, type ChunkPixels } from "./terrainChunks";

const ROCK = TERRAIN_DRAW_COLORS.rock;

// 40 x 40 tiles of ground with a rock block of 20 x 20 tiles (tiles 10..29).
const W = 40;
let codes = "";
for (let ty = 0; ty < W; ty++) for (let tx = 0; tx < W; tx++) codes += tx >= 10 && tx < 30 && ty >= 10 && ty < 30 ? "r" : "g";
const map = parseMap(W, W, codes.slice(0, -1) + "P");
const isRockTile = (tx: number, ty: number) => terrainAt(map, tx, ty) === "rock";

function render(draw: (c: ChunkPixels) => void): { floor: ChunkPixels; drawn: ChunkPixels } {
  const floor = chunkPixels(map, 0, 0, chunkPainter);
  const drawn = { ...floor, pixels: floor.pixels.slice() };
  draw(drawn);
  return { floor, drawn };
}

const brightness = (c: ChunkPixels, x: number, y: number) => {
  const i = (y * c.width + x) * 4;
  return c.pixels[i] + c.pixels[i + 1] + c.pixels[i + 2];
};

describe("valueNoise", () => {
  it("lies in [-1, 1], is deterministic and smooth", () => {
    for (let i = 0; i < 500; i++) {
      const { v } = valueNoise(i * 3.7, i * 1.3, 12, 1);
      expect(Math.abs(v)).toBeLessThanOrEqual(1);
      expect(valueNoise(i * 3.7, i * 1.3, 12, 1).v).toBe(v);
    }
  });

  it("has the derivatives of its value", () => {
    for (let i = 0; i < 200; i++) {
      const x = 0.3 + i * 2.9;
      const y = 0.7 + i * 1.7;
      const n = valueNoise(x, y, 12, 2);
      const e = 0.001;
      expect(n.dx).toBeCloseTo((valueNoise(x + e, y, 12, 2).v - valueNoise(x - e, y, 12, 2).v) / (2 * e), 4);
      expect(n.dy).toBeCloseTo((valueNoise(x, y + e, 12, 2).v - valueNoise(x, y - e, 12, 2).v) / (2 * e), 4);
    }
  });
});

describe("rockDepth", () => {
  it("is 0 off the rock, half a tile on its edge, and grows inwards up to ROCK_RELIEF_TILES", () => {
    expect(rockDepth(map, 5, 5)).toBe(0);
    expect(rockDepth(map, 10, 20)).toBe(0.5);
    expect(rockDepth(map, 11, 20)).toBe(1.5);
    expect(rockDepth(map, 12, 20)).toBe(2.5);
    expect(rockDepth(map, 20, 20)).toBe(ROCK_RELIEF_TILES);
  });
});

describe("drawRockRelief", () => {
  const { floor, drawn } = render((c) => drawRockRelief(map, c, 0, 0));

  it("leaves other terrain alone", () => {
    for (let y = 0; y < floor.height; y += 3) {
      for (let x = 0; x < floor.width; x += 3) {
        if (isRockTile(Math.floor(x / TILE_SIZE), Math.floor(y / TILE_SIZE))) continue;
        expect(brightness(drawn, x, y)).toBe(brightness(floor, x, y));
      }
    }
  });

  it("lights the slope facing the upper left and darkens the one facing the lower right", () => {
    // Along the diagonal: the upper left edge slope (tiles 10..12) against the lower right one (27..29).
    let lit = 0;
    let dark = 0;
    for (let t = 0; t < 25; t++) {
      lit += brightness(drawn, 102 + t, 102 + t) - brightness(floor, 102 + t, 102 + t);
      dark += brightness(drawn, 297 - t, 297 - t) - brightness(floor, 297 - t, 297 - t);
    }
    expect(lit).toBeGreaterThan(0);
    expect(dark).toBeLessThan(0);
  });
});

describe("rock details", () => {
  const color = hexToRgb(ROCK);

  it("put edge boulders on rock tiles at the edge only", () => {
    for (let ty = 0; ty < W; ty++) {
      for (let tx = 0; tx < W; tx++) {
        const b = edgeBoulderAt(map, tx, ty, color);
        const edge = isRockTile(tx, ty) && !(isRockTile(tx - 1, ty - 1) && isRockTile(tx + 1, ty + 1) && isRockTile(tx - 1, ty + 1) && isRockTile(tx + 1, ty - 1) && isRockTile(tx - 1, ty) && isRockTile(tx + 1, ty) && isRockTile(tx, ty - 1) && isRockTile(tx, ty + 1));
        expect(b !== null).toBe(edge);
        if (b) {
          expect(Math.floor(b.x / TILE_SIZE)).toBe(tx);
          expect(Math.floor(b.y / TILE_SIZE)).toBe(ty);
          expect(b.radius).toBeLessThanOrEqual(BOULDER_MAX_RADIUS);
        }
      }
    }
  });

  it("put the other boulders away from the edge, and cracks on rock only", () => {
    let boulders = 0;
    let cracks = 0;
    for (let cy = 0; cy < W / 2; cy++) {
      for (let cx = 0; cx < W / 2; cx++) {
        const b = innerBoulderAt(map, cx, cy, color);
        if (b) {
          boulders++;
          expect(rockDepth(map, Math.floor(b.x / TILE_SIZE), Math.floor(b.y / TILE_SIZE))).toBeGreaterThanOrEqual(1);
        }
      }
    }
    for (let cy = 0; cy < 14; cy++) {
      for (let cx = 0; cx < 14; cx++) {
        for (const p of crackAt(map, cx, cy)) {
          cracks++;
          expect(isRockTile(Math.floor(p.x / TILE_SIZE), Math.floor(p.y / TILE_SIZE))).toBe(true);
        }
      }
    }
    expect(boulders).toBeGreaterThan(5);
    expect(cracks).toBeGreaterThan(50);
  });

  it("only change other terrain close to the rock: edge boulders and the shadow to the lower right", () => {
    const { floor, drawn } = render((c) => drawRockDetails(map, c, 0, 0, ROCK));
    const reach = TILE_SIZE / 2 + 4 + 2 + BOULDER_MAX_RADIUS * 1.15 + 2 + 1;
    let changed = 0;
    for (let y = 0; y < floor.height; y++) {
      for (let x = 0; x < floor.width; x++) {
        if (isRockTile(Math.floor(x / TILE_SIZE), Math.floor(y / TILE_SIZE))) continue;
        if (brightness(drawn, x, y) === brightness(floor, x, y)) continue;
        changed++;
        const dx = Math.max(100 - x, 0, x - 299);
        const dy = Math.max(100 - y, 0, y - 299);
        expect(Math.hypot(dx, dy)).toBeLessThanOrEqual(Math.max(reach, ROCK_SHADOW_OFFSET * Math.SQRT2));
      }
    }
    expect(changed).toBeGreaterThan(500);
  });

  it("look the same across chunk borders", () => {
    const draw = (c: ChunkPixels, ox: number, oy: number) => {
      drawRockRelief(map, c, ox, oy);
      drawRockDetails(map, c, ox, oy, ROCK);
    };
    const { floor, drawn: whole } = render((c) => draw(c, 0, 0));
    // A part with its corner on the upper left edge of the rock block.
    const ox = 95;
    const oy = 85;
    const part: ChunkPixels = { width: 120, height: 90, pixels: new Uint8ClampedArray(new ArrayBuffer(120 * 90 * 4)) };
    for (let y = 0; y < part.height; y++) {
      const from = ((oy + y) * floor.width + ox) * 4;
      part.pixels.set(floor.pixels.subarray(from, from + part.width * 4), y * part.width * 4);
    }
    draw(part, ox, oy);
    for (let y = 0; y < part.height; y++) {
      for (let x = 0; x < part.width; x++) {
        const i = (y * part.width + x) * 4;
        const j = ((oy + y) * whole.width + ox + x) * 4;
        expect([part.pixels[i], part.pixels[i + 1], part.pixels[i + 2]]).toEqual([whole.pixels[j], whole.pixels[j + 1], whole.pixels[j + 2]]);
      }
    }
  });
});
