import { TILE_SIZE, parseMap } from "@prymoris/shared";
import { TERRAIN_DRAW_COLORS } from "./terrain";
import type { ChunkPixels } from "./terrainChunks";
import { groundPainter } from "./volcanoTexture";

/** Test helper: the RGB color the ground texture gives the pixel at world (x, y). */
export function groundPixel(x: number, y: number): number[] {
  const chunk: ChunkPixels = { width: TILE_SIZE, height: TILE_SIZE, pixels: new Uint8ClampedArray(TILE_SIZE * TILE_SIZE * 4) };
  groundPainter(TERRAIN_DRAW_COLORS.ground)(parseMap(1, 1, "P"), Math.floor(x / TILE_SIZE), Math.floor(y / TILE_SIZE), chunk, 0, 0);
  const i = ((y % TILE_SIZE) * TILE_SIZE + (x % TILE_SIZE)) * 4;
  return [chunk.pixels[i], chunk.pixels[i + 1], chunk.pixels[i + 2]];
}
