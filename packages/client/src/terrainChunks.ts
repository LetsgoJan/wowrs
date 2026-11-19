import { TILE_SIZE, terrainAt, type GameMap } from "@wowrs/shared";

/**
 * The terrain is drawn in square chunks of CHUNK_TILES x CHUNK_TILES tiles, at one canvas
 * pixel per world unit. A chunk is rendered once, when it first comes into view, and kept.
 */
export const CHUNK_TILES = 64;
export const CHUNK_SIZE = CHUNK_TILES * TILE_SIZE;

export type Rgb = [number, number, number];

export function hexToRgb(hex: string): Rgb {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

export interface ChunkPixels {
  width: number;
  height: number;
  pixels: Uint8ClampedArray<ArrayBuffer>;
}

/** The chunks (by chunk index) that are visible on a screen of `width` x `height` around the camera. */
export function visibleChunks(
  map: GameMap,
  camX: number,
  camY: number,
  width: number,
  height: number,
): { cx: number; cy: number }[] {
  const maxX = Math.ceil(map.width / CHUNK_TILES) - 1;
  const maxY = Math.ceil(map.height / CHUNK_TILES) - 1;
  const x0 = Math.max(0, Math.floor((camX - width / 2) / CHUNK_SIZE));
  const y0 = Math.max(0, Math.floor((camY - height / 2) / CHUNK_SIZE));
  const x1 = Math.min(maxX, Math.floor((camX + width / 2) / CHUNK_SIZE));
  const y1 = Math.min(maxY, Math.floor((camY + height / 2) / CHUNK_SIZE));
  const chunks: { cx: number; cy: number }[] = [];
  for (let cy = y0; cy <= y1; cy++) for (let cx = x0; cx <= x1; cx++) chunks.push({ cx, cy });
  return chunks;
}

/**
 * Colors one world pixel. `x`, `y` are world coordinates (whole units) inside tile (tileX, tileY).
 * Returns the RGB color for that pixel.
 */
export type PixelColorer = (map: GameMap, x: number, y: number, tileX: number, tileY: number) => Rgb;

/** RGBA pixels of one chunk (smaller at the right and bottom edge of the map). */
export function chunkPixels(map: GameMap, cx: number, cy: number, colorPixel: PixelColorer): ChunkPixels {
  const tileX0 = cx * CHUNK_TILES;
  const tileY0 = cy * CHUNK_TILES;
  const width = Math.max(0, Math.min(CHUNK_TILES, map.width - tileX0)) * TILE_SIZE;
  const height = Math.max(0, Math.min(CHUNK_TILES, map.height - tileY0)) * TILE_SIZE;
  const pixels = new Uint8ClampedArray(new ArrayBuffer(width * height * 4));
  for (let py = 0; py < height; py++) {
    const y = tileY0 * TILE_SIZE + py;
    const tileY = Math.floor(y / TILE_SIZE);
    for (let px = 0; px < width; px++) {
      const x = tileX0 * TILE_SIZE + px;
      const [r, g, b] = colorPixel(map, x, y, Math.floor(x / TILE_SIZE), tileY);
      const i = (py * width + px) * 4;
      pixels[i] = r;
      pixels[i + 1] = g;
      pixels[i + 2] = b;
      pixels[i + 3] = 255;
    }
  }
  return { width, height, pixels };
}

/** Flat colors: every pixel of a tile in the color of its terrain. */
export function flatColorer(colors: Record<string, string>): PixelColorer {
  const rgb = Object.fromEntries(Object.entries(colors).map(([t, c]) => [t, hexToRgb(c)]));
  return (map, _x, _y, tileX, tileY) => rgb[terrainAt(map, tileX, tileY) ?? "ground"];
}
