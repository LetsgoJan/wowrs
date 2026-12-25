import { describe, it, expect } from "vitest";
import { TILE_SIZE, parseMap } from "@prymoris/shared";
import { JOINT_WIDTH, STONE_CELL, stoneCenter, stonePixel, stoneShade } from "./stoneTexture";
import { TERRAIN_DRAW_COLORS, chunkPainter } from "./terrain";
import { groundPixel } from "./testGround";
import { chunkPixels, hexToRgb } from "./terrainChunks";

describe("stone centers", () => {
  it("lie inside their own cell and are deterministic", () => {
    for (let cy = -5; cy < 5; cy++) {
      for (let cx = -5; cx < 5; cx++) {
        const c = stoneCenter(cx, cy);
        expect(Math.floor(c.x / STONE_CELL)).toBe(cx);
        expect(Math.floor(c.y / STONE_CELL)).toBe(cy);
        expect(stoneCenter(cx, cy)).toEqual(c);
      }
    }
  });
});

describe("stonePixel", () => {
  it("belongs to the stone with the nearest center", () => {
    for (let i = 0; i < 300; i++) {
      const x = (i * 37) % 200;
      const y = (i * 53) % 200;
      const p = stonePixel(x, y);
      const own = stoneCenter(p.cellX, p.cellY);
      const dOwn = Math.hypot(own.x - x - 0.5, own.y - y - 0.5);
      for (let cy = p.cellY - 2; cy <= p.cellY + 2; cy++) {
        for (let cx = p.cellX - 2; cx <= p.cellX + 2; cx++) {
          const c = stoneCenter(cx, cy);
          expect(dOwn).toBeLessThanOrEqual(Math.hypot(c.x - x - 0.5, c.y - y - 0.5) + 1e-9);
        }
      }
    }
  });
});

describe("stoneShade", () => {
  it("draws dark joints between the stones and lighter stones", () => {
    let joints = 0;
    let stones = 0;
    for (let y = 0; y < 100; y++) {
      for (let x = 0; x < 100; x++) {
        const p = stonePixel(x, y);
        const f = stoneShade(p, x, y);
        if (p.edge < JOINT_WIDTH / 2) {
          joints++;
          expect(f).toBeLessThan(0.7);
        } else {
          stones++;
          expect(f).toBeGreaterThan(0.7);
        }
      }
    }
    expect(joints).toBeGreaterThan(500);
    expect(stones).toBeGreaterThan(joints * 3);
  });

  it("lights the upper left bevel of a stone more than the lower right one", () => {
    let upperLeft = 0;
    let lowerRight = 0;
    for (let y = 0; y < 200; y++) {
      for (let x = 0; x < 200; x++) {
        const p = stonePixel(x, y);
        if (p.edge < JOINT_WIDTH / 2 || p.edge > 2) continue;
        const f = stoneShade(p, x, y) / stoneShade({ ...p, edge: 100 }, x, y);
        if (p.dx < -2 && p.dy < -2) upperLeft += f - 1;
        if (p.dx > 2 && p.dy > 2) lowerRight += f - 1;
      }
    }
    expect(upperLeft).toBeGreaterThan(0);
    expect(lowerRight).toBeLessThan(0);
  });
});

describe("stone painter", () => {
  // 3 x 1 tiles: stone, ground, the player spawn.
  const map = parseMap(3, 1, "sgP");
  const chunk = chunkPixels(map, 0, 0, chunkPainter);

  it("paints stone tiles only, with variation around the stone color", () => {
    const stone = hexToRgb(TERRAIN_DRAW_COLORS.stone);
    const seen = new Set<number>();
    for (let y = 0; y < TILE_SIZE; y++) {
      for (let x = 0; x < TILE_SIZE; x++) {
        const i = (y * chunk.width + x) * 4;
        seen.add(chunk.pixels[i]);
        expect(chunk.pixels[i]).toBeLessThanOrEqual(stone[0] * 1.4);
      }
    }
    expect(seen.size).toBeGreaterThan(5);
    const i = (4 * chunk.width + TILE_SIZE + 4) * 4;
    expect([chunk.pixels[i], chunk.pixels[i + 1], chunk.pixels[i + 2]]).toEqual(groundPixel(TILE_SIZE + 4, 4));
  });
});
