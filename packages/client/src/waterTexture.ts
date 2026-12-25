import { TILE_SIZE, terrainAt, type GameMap } from "@prymoris/shared";
import { hash2 } from "./grassTexture";
import { hexToRgb, type ChunkPixels, type Rgb } from "./terrainChunks";
import { chamferDistance, terrainDepthGrid } from "./terrainDepth";
import { visualTerrainAt } from "./terrainShape";

/**
 * Procedural water: light and shallow at the shore, turning deep blue further out, with short
 * light ripples and a line of foam along the shore. The shore follows the drawn shape of the
 * terrain (see terrainShape), with diagonal edges. Everything is derived from the position,
 * so it always looks the same (the water does not move).
 */

/** The water reaches its deepest color this many tiles from the shore. */
export const WATER_DEEP_TILES = 30;
export const WATER_SHALLOW_COLOR = "#3fa7d6";
export const WATER_DEEP_COLOR = "#0e4f99";
/** Foam covers the first FOAM_WIDTH pixels from the shore line, fading out. */
export const FOAM_WIDTH = 3;
const FOAM_COLOR: Rgb = [232, 244, 250];
/** A second, broken line of foam lies about this far (pixels) from the shore. */
const FOAM_RING = 6;
const FOAM_RING_WIDTH = 1.2;
const shallowRgb = hexToRgb(WATER_SHALLOW_COLOR);
const deepRgb = hexToRgb(WATER_DEEP_COLOR);

/** Smooth noise that repeats every `period` pixels (a multiple of `cell`), in [-1, 1]. */
export function periodicNoise(x: number, y: number, cell: number, period: number, seed: number): number {
  const n = period / cell;
  const wrap = (i: number) => ((i % n) + n) % n;
  const gx = x / cell;
  const gy = y / cell;
  const ix = Math.floor(gx);
  const iy = Math.floor(gy);
  const fx = gx - ix;
  const fy = gy - iy;
  const sx = fx * fx * (3 - 2 * fx);
  const sy = fy * fy * (3 - 2 * fy);
  const h = (i: number, j: number) => hash2(wrap(i), wrap(j), seed) * 2 - 1;
  const top = h(ix, iy) + (h(ix + 1, iy) - h(ix, iy)) * sx;
  const bottom = h(ix, iy + 1) + (h(ix + 1, iy + 1) - h(ix, iy + 1)) * sx;
  return top + (bottom - top) * sy;
}

const smoothstep = (a: number, b: number, v: number) => {
  const t = Math.max(0, Math.min(1, (v - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

/**
 * A repeating square of `period` x `period` brightness factors with ripples: short, wavy, light
 * crests roughly `wavelength` pixels apart (period must be a multiple of wavelength and cell).
 */
function ripplePattern(period: number, cell: number, wavelength: number, seed: number): Float32Array {
  const pattern = new Float32Array(period * period);
  for (let y = 0; y < period; y++) {
    for (let x = 0; x < period; x++) {
      const wobble = periodicNoise(x, y, cell, period, seed);
      const wave = Math.sin((y / wavelength + wobble * 1.5) * Math.PI * 2);
      const dashes = periodicNoise(x, y, cell / 2, period, seed + 1);
      const crest = smoothstep(0.9, 1, wave) * smoothstep(0.35, 0.7, dashes);
      pattern[y * period + x] = 1 + 0.15 * crest;
    }
  }
  return pattern;
}

/** Large, soft variations in brightness. */
function swellPattern(period: number, cell: number, seed: number): Float32Array {
  const pattern = new Float32Array(period * period);
  for (let y = 0; y < period; y++) {
    for (let x = 0; x < period; x++) pattern[y * period + x] = 1 + 0.05 * periodicNoise(x, y, cell, period, seed);
  }
  return pattern;
}

/**
 * The water texture is the product of three repeating patterns of different sizes, so together
 * they only repeat every 1792 pixels. They are made once, when first needed.
 */
let patterns: { a: Float32Array; b: Float32Array; swell: Float32Array } | null = null;
const PERIOD_A = 128;
const PERIOD_B = 112;
const PERIOD_SWELL = 256;

const mod = (v: number, p: number) => ((v % p) + p) % p;

/** The three patterns, made when first needed. */
function waterPatterns() {
  patterns ??= {
    a: ripplePattern(PERIOD_A, 32, 8, 800),
    b: ripplePattern(PERIOD_B, 28, 7, 810),
    swell: swellPattern(PERIOD_SWELL, 64, 820),
  };
  return patterns;
}

/** Brightness factor of the water texture at world (x, y). */
export function waterPattern(x: number, y: number): number {
  const patterns = waterPatterns();
  return (
    patterns.a[mod(y, PERIOD_A) * PERIOD_A + mod(x, PERIOD_A)] *
    patterns.b[mod(y + 37, PERIOD_B) * PERIOD_B + mod(x + 53, PERIOD_B)] *
    patterns.swell[mod(y, PERIOD_SWELL) * PERIOD_SWELL + mod(x, PERIOD_SWELL)]
  );
}

/** The color of water `shore` pixels from the shore line at world (x, y). */
export function waterColor(shore: number, x: number, y: number, out: Rgb = [0, 0, 0]): Rgb {
  return shadeWater(shore, x, y, waterPattern(x, y), out);
}

/** waterColor with the pattern factor `f` at (x, y) already looked up. */
function shadeWater(shore: number, x: number, y: number, f: number, out: Rgb): Rgb {
  const deep = smoothstep(0, 1, shore / (WATER_DEEP_TILES * TILE_SIZE));
  let r = (shallowRgb[0] + (deepRgb[0] - shallowRgb[0]) * deep) * f;
  let g = (shallowRgb[1] + (deepRgb[1] - shallowRgb[1]) * deep) * f;
  let b = (shallowRgb[2] + (deepRgb[2] - shallowRgb[2]) * deep) * f;
  // Foam (only near the shore): solid at the shore line, fading out, with a grainy edge;
  // plus a broken second line.
  if (shore < FOAM_RING + FOAM_RING_WIDTH) {
    let foam = shore < FOAM_WIDTH ? (1 - Math.max(0, shore) / FOAM_WIDTH) * (0.6 + 0.4 * hash2(x, y, 830)) : 0;
    const ring = Math.max(0, 1 - Math.abs(shore - FOAM_RING) / FOAM_RING_WIDTH);
    if (ring > 0) foam = Math.max(foam, ring * 0.5 * smoothstep(0.1, 0.5, periodicNoise(x, y, 16, 256, 831)));
    r += (FOAM_COLOR[0] - r) * foam;
    g += (FOAM_COLOR[1] - g) * foam;
    b += (FOAM_COLOR[2] - b) * foam;
  }
  out[0] = r;
  out[1] = g;
  out[2] = b;
  return out;
}

/**
 * Near the shore, the distance to it is measured per pixel, up to this many pixels; further
 * out it comes from the depth of the tiles.
 */
const SHORE_REACH = 2 * TILE_SIZE;

/**
 * Draws the water into a chunk whose top-left corner is at world (originX, originY), over the
 * tiles: on every pixel where the drawn shape of the terrain (see terrainShape) is water. The
 * shore follows that shape, with its diagonal edges, and so does the foam along it.
 */
export function drawWater(map: GameMap, chunk: ChunkPixels, originX: number, originY: number): void {
  const { width, height, pixels } = chunk;
  // Distance to the shore per tile center (in tiles): depth for water, -0.5 for land.
  // Outside the map counts as water. One tile of margin around the chunk.
  const tx0 = Math.floor(originX / TILE_SIZE) - 1;
  const ty0 = Math.floor(originY / TILE_SIZE) - 1;
  const cols = Math.ceil(width / TILE_SIZE) + 3;
  const rows = Math.ceil(height / TILE_SIZE) + 3;
  const depth = terrainDepthGrid(map, "water", WATER_DEEP_TILES, tx0, ty0, cols, rows);
  let anyWater = false;
  for (let j = 0; j < rows; j++) {
    for (let i = 0; i < cols; i++) {
      const t = terrainAt(map, tx0 + i, ty0 + j);
      const k = j * cols + i;
      if (t === "water") anyWater = true;
      depth[k] = t === null ? WATER_DEEP_TILES : t === "water" ? depth[k] : -0.5;
    }
  }
  if (!anyWater) return;

  const isWater = (t: string | null) => t === null || t === "water";
  /** Can tile (tx, ty) have water pixels (it is water, or a corner of it can be cut to water)? */
  const mayHaveWater = (tx: number, ty: number) =>
    terrainAt(map, tx, ty) === "water" ||
    terrainAt(map, tx - 1, ty) === "water" ||
    terrainAt(map, tx + 1, ty) === "water" ||
    terrainAt(map, tx, ty - 1) === "water" ||
    terrainAt(map, tx, ty + 1) === "water";
  /** Can tile (tx, ty) have land pixels? */
  const mayHaveLand = (tx: number, ty: number) =>
    !isWater(terrainAt(map, tx, ty)) ||
    !isWater(terrainAt(map, tx - 1, ty)) ||
    !isWater(terrainAt(map, tx + 1, ty)) ||
    !isWater(terrainAt(map, tx, ty - 1)) ||
    !isWater(terrainAt(map, tx, ty + 1));

  // Distance (in pixels, between pixel centers) from every water pixel to the nearest land
  // pixel, over the chunk plus a margin of SHORE_REACH; Infinity if further.
  const R = SHORE_REACH;
  const dw = width + 2 * R;
  const dh = height + 2 * R;
  const dist = new Float32Array(dw * dh);
  for (let ty = Math.floor((originY - R) / TILE_SIZE); ty * TILE_SIZE < originY + height + R; ty++) {
    for (let tx = Math.floor((originX - R) / TILE_SIZE); tx * TILE_SIZE < originX + width + R; tx++) {
      const land = mayHaveLand(tx, ty);
      const water = mayHaveWater(tx, ty);
      for (let y = Math.max(ty * TILE_SIZE, originY - R); y < Math.min((ty + 1) * TILE_SIZE, originY + height + R); y++) {
        for (let x = Math.max(tx * TILE_SIZE, originX - R); x < Math.min((tx + 1) * TILE_SIZE, originX + width + R); x++) {
          const isLand = land && (!water || !isWater(visualTerrainAt(map, x, y)));
          dist[(y - originY + R) * dw + x - originX + R] = isLand ? 0 : Infinity;
        }
      }
    }
  }
  chamferDistance(dist, dw, dh);

  /** Do this tile and its 8 neighbours all lie in deep water (so the shore does not matter)? */
  const deepAround = (i: number, j: number) => {
    for (let dj = -1; dj <= 1; dj++) {
      for (let di = -1; di <= 1; di++) if (depth[(j + dj) * cols + i + di] < WATER_DEEP_TILES) return false;
    }
    return true;
  };
  /** Fast path for a tile in deep water: the deep color times the pattern (as in waterPattern). */
  const { a, b, swell } = waterPatterns();
  const drawDeepTile = (tx: number, ty: number) => {
    for (let y = Math.max(ty * TILE_SIZE, originY); y < Math.min((ty + 1) * TILE_SIZE, originY + height); y++) {
      const ly = y - originY;
      const rowA = mod(y, PERIOD_A) * PERIOD_A;
      const rowB = mod(y + 37, PERIOD_B) * PERIOD_B;
      const rowSwell = mod(y, PERIOD_SWELL) * PERIOD_SWELL;
      for (let x = Math.max(tx * TILE_SIZE, originX); x < Math.min((tx + 1) * TILE_SIZE, originX + width); x++) {
        const f = a[rowA + mod(x, PERIOD_A)] * b[rowB + mod(x + 53, PERIOD_B)] * swell[rowSwell + mod(x, PERIOD_SWELL)];
        const p = (ly * width + x - originX) * 4;
        pixels[p] = deepRgb[0] * f;
        pixels[p + 1] = deepRgb[1] * f;
        pixels[p + 2] = deepRgb[2] * f;
      }
    }
  };

  const color: Rgb = [0, 0, 0];
  for (let ty = Math.floor(originY / TILE_SIZE); ty * TILE_SIZE < originY + height; ty++) {
    for (let tx = Math.floor(originX / TILE_SIZE); tx * TILE_SIZE < originX + width; tx++) {
      if (!mayHaveWater(tx, ty)) continue;
      if (terrainAt(map, tx, ty) === "water" && deepAround(tx - tx0, ty - ty0)) {
        drawDeepTile(tx, ty);
        continue;
      }
      for (let y = Math.max(ty * TILE_SIZE, originY); y < Math.min((ty + 1) * TILE_SIZE, originY + height); y++) {
        const ly = y - originY;
        const v = (y + 0.5) / TILE_SIZE - 0.5 - ty0;
        const j = Math.floor(v);
        const fy = v - j;
        const rowA = mod(y, PERIOD_A) * PERIOD_A;
        const rowB = mod(y + 37, PERIOD_B) * PERIOD_B;
        const rowSwell = mod(y, PERIOD_SWELL) * PERIOD_SWELL;
        for (let x = Math.max(tx * TILE_SIZE, originX); x < Math.min((tx + 1) * TILE_SIZE, originX + width); x++) {
          const lx = x - originX;
          const d = dist[(ly + R) * dw + lx + R];
          if (d === 0) continue; // land
          // Near the shore the measured distance (to the edge of the land pixel), further out
          // the depth of the tiles, blended where they meet.
          let shore = d - 0.5;
          if (d > R / 2) {
            const u = (x + 0.5) / TILE_SIZE - 0.5 - tx0;
            const i = Math.floor(u);
            const fx = u - i;
            const k = j * cols + i;
            const top = depth[k] + (depth[k + 1] - depth[k]) * fx;
            const bottom = depth[k + cols] + (depth[k + cols + 1] - depth[k + cols]) * fx;
            const far = (top + (bottom - top) * fy) * TILE_SIZE;
            shore = d >= R ? far : shore + (far - shore) * smoothstep(R / 2, R, d);
          }
          const f = a[rowA + mod(x, PERIOD_A)] * b[rowB + mod(x + 53, PERIOD_B)] * swell[rowSwell + mod(x, PERIOD_SWELL)];
          shadeWater(shore, x, y, f, color);
          const p = (ly * width + lx) * 4;
          pixels[p] = color[0];
          pixels[p + 1] = color[1];
          pixels[p + 2] = color[2];
        }
      }
    }
  }
}
