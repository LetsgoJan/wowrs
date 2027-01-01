import type { GameMap } from "@prymoris/shared";
import { drawTrees } from "./forestTexture";
import type { ChunkPixels } from "./terrainChunks";
import { drawWoods } from "./woodTexture";

/**
 * The crowns of the trees of the forests are a part of the ground (see terrainChunks.ts), which is drawn before everything that stands on
 * it. What stands at the edge of a forest leaves out what these crowns hang over, so that they seem to be above it.
 */

/** Where crowns hang in a square with its upper left corner at (x0, y0), in whole units: opaque pixels, the rest is clear. Null: nowhere. */
export function forestCover(map: GameMap, x0: number, y0: number, size: number): ChunkPixels | null {
  const cover: ChunkPixels = { width: size, height: size, pixels: new Uint8ClampedArray(new ArrayBuffer(size * size * 4)) };
  drawTrees(map, cover, x0, y0);
  drawWoods(map, cover, x0, y0, true);
  // Everything was black, and the shadows of the trees leave it black: what has a color is a crown.
  let any = false;
  const { pixels } = cover;
  for (let i = 0; i < pixels.length; i += 4) {
    const covered = pixels[i] + pixels[i + 1] + pixels[i + 2] > 0;
    pixels[i + 3] = covered ? 255 : 0;
    any ||= covered;
  }
  return any ? cover : null;
}
