import { describe, it, expect } from "vitest";
import { TILE_SIZE, parseMap, terrainAtPoint, type GameMap, type Terrain } from "@prymoris/shared";
import { cutTileCorners, visualTerrainAt } from "./terrainShape";
import { regionPixels, type ChunkPixels } from "./terrainChunks";

const T = TILE_SIZE;

/** The pixels of tile (tx, ty) drawn as `terrain`. */
function pixelsOf(map: GameMap, tx: number, ty: number, terrain: Terrain): { x: number; y: number }[] {
  const found: { x: number; y: number }[] = [];
  for (let y = ty * T; y < (ty + 1) * T; y++) {
    for (let x = tx * T; x < (tx + 1) * T; x++) if (visualTerrainAt(map, x, y) === terrain) found.push({ x, y });
  }
  return found;
}

describe("visualTerrainAt", () => {
  it("leaves straight edges between tiles alone", () => {
    const map = parseMap(4, 2, "ggww" + "ggwP");
    expect(pixelsOf(map, 1, 0, "ground")).toHaveLength(T * T);
    expect(pixelsOf(map, 2, 0, "water")).toHaveLength(T * T);
  });

  it("connects a staircase of tiles with one straight diagonal line", () => {
    // x x o o
    // x x x o
    // x x x x
    const map = parseMap(4, 3, "ggww" + "gggw" + "gggP");
    // The line runs from the middle of the top of tile (2, 1) to the middle of the bottom of
    // tile (3, 1): pixels with x - y > 15 are water, the others ground.
    for (let y = T; y < 2 * T; y++) {
      for (let x = 2 * T; x < 4 * T; x++) expect(visualTerrainAt(map, x, y)).toBe(x - y >= 15 ? "water" : "ground");
    }
  });

  it("turns a single tile into a diamond", () => {
    const map = parseMap(3, 3, "www" + "wgw" + "wwP");
    for (let y = T; y < 2 * T; y++) {
      for (let x = T; x < 2 * T; x++) {
        // Distance from the center of the tile, along both axes, in pixels.
        const d = Math.abs(x + 0.5 - 1.5 * T) + Math.abs(y + 0.5 - 1.5 * T);
        if (d < T / 2) expect(visualTerrainAt(map, x, y)).toBe("ground");
        if (d > T / 2) expect(visualTerrainAt(map, x, y)).toBe("water");
      }
    }
  });

  it("does not cut corners in a checkerboard, where both terrains touch diagonally", () => {
    const map = parseMap(2, 3, "gw" + "wg" + "gP");
    expect(pixelsOf(map, 0, 0, "ground")).toHaveLength(T * T);
    expect(pixelsOf(map, 1, 0, "water")).toHaveLength(T * T);
  });

  it("only cuts a corner when both tiles beside it have the same terrain", () => {
    const map = parseMap(3, 3, "gwg" + "ggs" + "ggP"); // tile (1, 1): water above, stone to the right
    expect(pixelsOf(map, 0, 1, "ground")).toHaveLength(T * T);
    expect(pixelsOf(map, 1, 1, "ground")).toHaveLength(T * T);
  });

  it("keeps the edge of the map square", () => {
    const map = parseMap(2, 2, "gw" + "gP"); // the corners of tile (0, 0) facing the edge stay
    expect(pixelsOf(map, 0, 0, "ground")).toHaveLength(T * T);
    expect(visualTerrainAt(map, -1, 5)).toBeNull();
  });
});

describe("cutTileCorners", () => {
  /** Paints every tile in one color per terrain, plus a pattern so the source pixel shows. */
  const paint = (map: GameMap, tx: number, ty: number, chunk: ChunkPixels, px0: number, py0: number) => {
    const water = map.terrain[ty * map.width + tx] === "water";
    for (let y = 0; y < T; y++) {
      for (let x = 0; x < T; x++) {
        const k = ((py0 + y) * chunk.width + px0 + x) * 4;
        chunk.pixels[k] = water ? 0 : 200;
        chunk.pixels[k + 1] = x * 10 + y;
        chunk.pixels[k + 2] = water ? 200 : 0;
      }
    }
  };

  it("fills the cut corners with pixels of the neighbouring terrain, and leaves the rest", () => {
    const map = parseMap(3, 3, "www" + "wgw" + "wwP");
    const chunk = regionPixels(map, 0, 0, 3, 3, paint);
    const before = chunk.pixels.slice();
    cutTileCorners(map, chunk, 0, 0);
    for (let y = 0; y < 3 * T; y++) {
      for (let x = 0; x < 3 * T; x++) {
        const k = (y * chunk.width + x) * 4;
        const visual = visualTerrainAt(map, x, y);
        expect(chunk.pixels[k + 2]).toBe(visual === "water" ? 200 : visual === "ground" ? 0 : before[k + 2]);
        const inTile = x >= T && x < 2 * T && y >= T && y < 2 * T;
        if (!inTile) expect(chunk.pixels[k]).toBe(before[k]);
      }
    }
  });

  it("takes the pixel one tile further along, so the texture keeps its pattern", () => {
    const map = parseMap(3, 3, "www" + "wgw" + "wwP");
    const chunk = regionPixels(map, 0, 0, 3, 3, paint);
    cutTileCorners(map, chunk, 0, 0);
    // The top left pixel of the ground tile is close to both sides: it takes the pixel at the
    // same place in the tile to its left, with the same pattern value.
    const k = (T * chunk.width + T) * 4;
    expect(chunk.pixels[k + 1]).toBe(0);
  });

  it("works on a part of the map away from its origin", () => {
    const map = parseMap(4, 4, "wwww" + "wwww" + "wwgw" + "wwwP");
    const whole = regionPixels(map, 0, 0, 4, 4, paint);
    cutTileCorners(map, whole, 0, 0);
    const part = regionPixels(map, 1, 1, 3, 3, paint);
    cutTileCorners(map, part, T, T);
    for (let y = 0; y < 3 * T; y++) {
      for (let x = 0; x < 3 * T; x++) {
        const a = ((y + T) * whole.width + x + T) * 4;
        const b = (y * part.width + x) * 4;
        expect([...part.pixels.subarray(b, b + 3)]).toEqual([...whole.pixels.subarray(a, a + 3)]);
      }
    }
  });
});

describe("drawing and the game rules", () => {
  it("draw the same shape as the rules use", () => {
    const map = parseMap(6, 5, "ggwwrr" + "gggwrr" + "wgggww" + "wwgrrw" + "wwwrwP");
    for (let y = 0; y < 5 * T; y++) {
      for (let x = 0; x < 6 * T; x++) {
        const lx = (x % T) + 0.5;
        const ly = (y % T) + 0.5;
        // Pixels whose middle lies exactly on a diagonal go to one side or the other.
        if (Math.abs(Math.min(lx, T - lx) + Math.min(ly, T - ly) - T / 2) < 1e-9) continue;
        expect(visualTerrainAt(map, x, y)).toBe(terrainAtPoint(map, x + 0.5, y + 0.5));
      }
    }
  });
});
