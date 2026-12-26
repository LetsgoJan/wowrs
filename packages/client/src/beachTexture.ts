import { TILE_SIZE, terrainAt, type GameMap, type Terrain } from "@prymoris/shared";
import { hash2 } from "./grassTexture";
import { valueNoise } from "./rockTexture";
import { hexToRgb, setPixel, type TilePainter } from "./terrainChunks";

/**
 * Procedural textures of the beach. Everything is derived from the position.
 * - Sand: warm sand with a fine grain, soft wind ripples and a few shells and pebbles; it is
 *   darker (wet) close to the water.
 * - Shallow water: clear turquoise water over a sandy bottom, with a network of bright
 *   wavering light lines (caustics).
 * Both are walkable, so they are drawn flat and stay exactly within their tiles.
 */

export const SAND_COLOR = "#e2cd92";
export const WET_SAND_COLOR = "#ad9058";
export const SHALLOW_WATER_COLOR = "#4fc6bf";
const SEABED_COLOR = "#d6c58e";
const SHELL_COLOR = "#f7f0e2";
const PEBBLE_COLOR = "#9a8a6a";

/** Sand is wet up to this many pixels from the water (deep or shallow). */
export const WET_WIDTH = 16;
export const SHELL_CHANCE = 0.003;
const PEBBLE_CHANCE = 0.004;

const isWet = (t: Terrain | null) => t === "water" || t === "shallowWater";
const clamp01 = (v: number) => Math.max(0, Math.min(1, v));

/** Brightness factor of a sand pixel at world (x, y): grain and wind ripples. */
export function sandShade(x: number, y: number): number {
  const ripple = Math.sin((x * 0.35 + y * 0.85 + valueNoise(x, y, 26, 901).v * 7) * 0.9) * 0.035;
  const patches = valueNoise(x, y, 34, 902).v * 0.04;
  return 1 + ripple + patches + (hash2(x, y, 903) - 0.5) * 0.08;
}

/**
 * Distances (pixels) from the pixels of tile (tileX, tileY) to the nearest water tile within
 * two tiles, or null when there is none (then no pixel of the tile is wet).
 */
export function waterNearby(map: GameMap, tileX: number, tileY: number): { x0: number; y0: number; x1: number; y1: number }[] | null {
  const tiles: { x0: number; y0: number; x1: number; y1: number }[] = [];
  for (let dy = -2; dy <= 2; dy++) {
    for (let dx = -2; dx <= 2; dx++) {
      if (!isWet(terrainAt(map, tileX + dx, tileY + dy))) continue;
      const x0 = (tileX + dx) * TILE_SIZE;
      const y0 = (tileY + dy) * TILE_SIZE;
      tiles.push({ x0, y0, x1: x0 + TILE_SIZE, y1: y0 + TILE_SIZE });
    }
  }
  return tiles.length ? tiles : null;
}

/** How wet the sand pixel at world (x, y) is: 1 at the water's edge, 0 from WET_WIDTH pixels away. */
export function sandWetness(map: GameMap, x: number, y: number): number {
  const tiles = waterNearby(map, Math.floor(x / TILE_SIZE), Math.floor(y / TILE_SIZE));
  return tiles ? wetness(tiles, x, y) : 0;
}

/** How wet the pixel at world (x, y) is, given the water tiles near its tile (see waterNearby). */
export function wetness(tiles: { x0: number; y0: number; x1: number; y1: number }[], x: number, y: number): number {
  const px = x + 0.5;
  const py = y + 0.5;
  let d = Infinity;
  for (const t of tiles) {
    const dx = Math.max(t.x0 - px, 0, px - t.x1);
    const dy = Math.max(t.y0 - py, 0, py - t.y1);
    d = Math.min(d, Math.hypot(dx, dy));
  }
  // The wet edge wavers a little.
  const edge = WET_WIDTH * (1 + valueNoise(x, y, 11, 904).v * 0.35);
  return clamp01(1 - d / edge);
}

/** Paints a sand tile: grain, wind ripples, shells and pebbles, and wet sand near the water. */
export function sandPainter(sandColor = SAND_COLOR): TilePainter {
  const dry = hexToRgb(sandColor);
  const wet = hexToRgb(WET_SAND_COLOR);
  const shell = hexToRgb(SHELL_COLOR);
  const pebble = hexToRgb(PEBBLE_COLOR);
  return (map, tileX, tileY, chunk, px0, py0) => {
    const water = waterNearby(map, tileX, tileY);
    for (let ly = 0; ly < TILE_SIZE; ly++) {
      const y = tileY * TILE_SIZE + ly;
      for (let lx = 0; lx < TILE_SIZE; lx++) {
        const x = tileX * TILE_SIZE + lx;
        const r = hash2(x, y, 905);
        if (r < SHELL_CHANCE) {
          setPixel(chunk, px0 + lx, py0 + ly, shell[0], shell[1], shell[2]);
          continue;
        }
        if (r < SHELL_CHANCE + PEBBLE_CHANCE) {
          setPixel(chunk, px0 + lx, py0 + ly, pebble[0], pebble[1], pebble[2]);
          continue;
        }
        const w = water ? wetness(water, x, y) : 0;
        const f = sandShade(x, y);
        const mix = (i: number) => (dry[i] + (wet[i] - dry[i]) * w) * f;
        setPixel(chunk, px0 + lx, py0 + ly, mix(0), mix(1), mix(2));
      }
    }
  };
}

/** Brightness of the light lines (caustics) on the bottom of shallow water at world (x, y): 0 to 1. */
export function caustic(x: number, y: number): number {
  // Bright where a wavy noise crosses zero: a network of thin, wavering lines.
  const v = valueNoise(x, y, 15, 911).v + valueNoise(x, y, 7, 912).v * 0.45;
  return clamp01(1 - Math.abs(v) / 0.09);
}

/** Paints a shallow water tile: turquoise water over a sandy bottom with light lines. */
export function shallowWaterPainter(waterColor = SHALLOW_WATER_COLOR): TilePainter {
  const water = hexToRgb(waterColor);
  const bed = hexToRgb(SEABED_COLOR);
  return (_map, tileX, tileY, chunk, px0, py0) => {
    for (let ly = 0; ly < TILE_SIZE; ly++) {
      const y = tileY * TILE_SIZE + ly;
      for (let lx = 0; lx < TILE_SIZE; lx++) {
        const x = tileX * TILE_SIZE + lx;
        // How much of the sandy bottom shows through: more in some places than in others.
        const clear = 0.22 + valueNoise(x, y, 40, 913).v * 0.12;
        const light = 1 + caustic(x, y) * 0.22 + (hash2(x, y, 914) - 0.5) * 0.03;
        const mix = (i: number) => (water[i] + (bed[i] - water[i]) * clear) * light;
        setPixel(chunk, px0 + lx, py0 + ly, mix(0), mix(1), mix(2));
      }
    }
  };
}
