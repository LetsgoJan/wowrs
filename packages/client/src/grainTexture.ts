import { TILE_SIZE } from "@prymoris/shared";
import { hash2 } from "./grassTexture";
import { valueNoise } from "./rockTexture";
import { hexToRgb, setPixel, type Rgb, type TilePainter } from "./terrainChunks";

/**
 * Procedural texture of a field of grain: ripe grain in rows, and stubble where it is cut already. The rows of all fields
 * run the same way, along the edges of the fields (see FIELD_ANGLE in shared/scripts/coastTerrain.cjs).
 * It is walkable, so it is drawn flat.
 */

export const GRAIN_COLOR = "#d2ae58";
const FIELD_ANGLE = 0.2;
const COS = Math.cos(FIELD_ANGLE);
const SIN = Math.sin(FIELD_ANGLE);
/** Pixels from one row to the next. */
const ROW = 6;
const [FURROW, EARS, STALKS] = ["#9c7a34", "#dab75e", "#c69f47"].map(hexToRgb);
const [CUT, BARE] = ["#c4aa6c", "#99804f"].map(hexToRgb);

/** Is the grain cut at world (x, y)? Big parts of the fields are, with an edge across the rows. */
export function isCut(x: number, y: number): boolean {
  const across = -x * SIN + y * COS;
  const along = x * COS + y * SIN;
  return valueNoise(across, along * 0.35, 90, 1001).v > 0.3;
}

export function grainPainter(): TilePainter {
  return (_map, tileX, tileY, chunk, px0, py0) => {
    for (let ly = 0; ly < TILE_SIZE; ly++) {
      const y = tileY * TILE_SIZE + ly;
      for (let lx = 0; lx < TILE_SIZE; lx++) {
        const x = tileX * TILE_SIZE + lx;
        const across = -x * SIN + y * COS + valueNoise(x, y, 20, 1002).v * 1.2;
        const row = ((across % ROW) + ROW) % ROW;
        const cut = isCut(x, y);
        const color: Rgb = cut ? (row < 2.4 ? CUT : BARE) : row < 1.8 ? FURROW : row < 4 ? EARS : STALKS;
        // The wind goes over the standing grain in soft waves.
        const wind = cut ? 1 : 1 + valueNoise(x, y, 34, 1003).v * 0.1;
        const f = wind * (1 + (hash2(x, y, 1004) - 0.5) * 0.16);
        setPixel(chunk, px0 + lx, py0 + ly, color[0] * f, color[1] * f, color[2] * f);
      }
    }
  };
}
