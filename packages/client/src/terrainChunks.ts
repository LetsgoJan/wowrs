import { TILE_SIZE, terrainAt, type GameMap } from "@prymoris/shared";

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
 * Where a chunk of `size` pixels comes on the canvas (in its pixels), with this view of the world. On whole pixels, so
 * chunks next to each other share an edge: otherwise what is under them shines through as a thin line.
 */
export function chunkOnScreen(
  view: { a: number; d: number; e: number; f: number },
  cx: number,
  cy: number,
  size: { width: number; height: number },
): { x: number; y: number; width: number; height: number } {
  const x = Math.round(view.e + cx * CHUNK_SIZE * view.a);
  const y = Math.round(view.f + cy * CHUNK_SIZE * view.d);
  const right = Math.round(view.e + (cx * CHUNK_SIZE + size.width) * view.a);
  const bottom = Math.round(view.f + (cy * CHUNK_SIZE + size.height) * view.d);
  return { x, y, width: right - x, height: bottom - y };
}

/** At least this many rendered chunks are kept, and always this many more than there are on screen. */
const MIN_CACHED_CHUNKS = 24;
const SPARE_CHUNKS = 12;

/**
 * How many rendered chunks are kept with this many on screen. Always more than are on screen (a very
 * large screen shows over 30): otherwise they push each other out and are rendered again every frame.
 */
export function chunksToKeep(onScreen: number): number {
  return Math.max(MIN_CACHED_CHUNKS, onScreen + SPARE_CHUNKS);
}

/**
 * Paints one tile (TILE_SIZE x TILE_SIZE pixels) into the RGB channels of a chunk's pixels.
 * (px0, py0) is the top-left pixel of the tile inside the chunk, `chunk` the chunk being filled.
 * Painting a whole tile per call is much faster than a call per pixel.
 */
export type TilePainter = (map: GameMap, tileX: number, tileY: number, chunk: ChunkPixels, px0: number, py0: number) => void;

/** Writes an RGB color to pixel (px, py) of a chunk. */
export function setPixel(chunk: ChunkPixels, px: number, py: number, r: number, g: number, b: number): void {
  const i = (py * chunk.width + px) * 4;
  chunk.pixels[i] = r;
  chunk.pixels[i + 1] = g;
  chunk.pixels[i + 2] = b;
}

/** RGBA pixels of one chunk (smaller at the right and bottom edge of the map). */
export function chunkPixels(map: GameMap, cx: number, cy: number, paintTile: TilePainter): ChunkPixels {
  const tileX0 = cx * CHUNK_TILES;
  const tileY0 = cy * CHUNK_TILES;
  const tilesX = Math.max(0, Math.min(CHUNK_TILES, map.width - tileX0));
  const tilesY = Math.max(0, Math.min(CHUNK_TILES, map.height - tileY0));
  return regionPixels(map, tileX0, tileY0, tilesX, tilesY, paintTile);
}

/**
 * RGBA pixels of a block of tilesX x tilesY tiles starting at tile (tileX0, tileY0), painted
 * with `paintTile`. Tiles outside the map are left black.
 */
export function regionPixels(
  map: GameMap,
  tileX0: number,
  tileY0: number,
  tilesX: number,
  tilesY: number,
  paintTile: TilePainter,
): ChunkPixels {
  const width = tilesX * TILE_SIZE;
  const height = tilesY * TILE_SIZE;
  const chunk: ChunkPixels = { width, height, pixels: new Uint8ClampedArray(new ArrayBuffer(width * height * 4)) };
  for (let ty = 0; ty < tilesY; ty++) {
    for (let tx = 0; tx < tilesX; tx++) {
      if (terrainAt(map, tileX0 + tx, tileY0 + ty) === null) continue;
      paintTile(map, tileX0 + tx, tileY0 + ty, chunk, tx * TILE_SIZE, ty * TILE_SIZE);
    }
  }
  for (let i = 3; i < chunk.pixels.length; i += 4) chunk.pixels[i] = 255; // fully opaque
  return chunk;
}

/** The part of `chunk` of width x height pixels starting at pixel (x0, y0). */
export function cropPixels(chunk: ChunkPixels, x0: number, y0: number, width: number, height: number): ChunkPixels {
  const pixels = new Uint8ClampedArray(new ArrayBuffer(width * height * 4));
  for (let y = 0; y < height; y++) {
    const from = ((y0 + y) * chunk.width + x0) * 4;
    pixels.set(chunk.pixels.subarray(from, from + width * 4), y * width * 4);
  }
  return { width, height, pixels };
}

/** Flat colors: every pixel of a tile in the color of its terrain. */
export function flatPainter(colors: Record<string, string>): TilePainter {
  const rgb = Object.fromEntries(Object.entries(colors).map(([t, c]) => [t, hexToRgb(c)]));
  return (map, tileX, tileY, chunk, px0, py0) => {
    const [r, g, b] = rgb[terrainAt(map, tileX, tileY) ?? "ground"];
    for (let py = py0; py < py0 + TILE_SIZE; py++) {
      for (let px = px0; px < px0 + TILE_SIZE; px++) setPixel(chunk, px, py, r, g, b);
    }
  };
}
