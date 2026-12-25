import { TILE_SIZE, terrainAt, type GameMap } from "@prymoris/shared";
import { drawBlob, type Blob } from "./blobs";
import { hash2 } from "./grassTexture";
import { BOULDER_STYLE, DETAIL_REACH, drawRelief, drawShadow, edgeBoulderAt, valueNoise, type ReliefStyle } from "./rockTexture";
import { hexToRgb, setPixel, type ChunkPixels, type TilePainter } from "./terrainChunks";

/**
 * Procedural textures of the snowy biome. Everything is derived from the position.
 * - Snow: soft white drifts lit from the upper left, faint wind ripples and glittering crystals.
 * - Snowy ground: trodden grey-white snow with patches of bare earth and small pebbles.
 * - Snowy mountain: a raised mass like the rock, but higher, with grey-blue stone at its foot
 *   and snow on top; it casts a shadow and has boulders along its edge.
 * Snow and snowy ground are walkable, so they are drawn flat and stay exactly within their tiles.
 */

export const SNOW_COLOR = "#eef2f7";
export const SNOWY_GROUND_COLOR = "#d3d8dd";
export const SNOWY_MOUNTAIN_STONE_COLOR = "#6f747d";
/** The snow on top of the mountains. */
export const MOUNTAIN_SNOW_COLOR = "#e4e9f0";
/** Bare earth showing through the snowy ground. */
const BARE_EARTH_COLOR = "#7d705c";
const PEBBLE_COLOR = "#8d8a86";

/** Drifts have about this size (pixels). */
const DRIFT_CELL = 40;
/** Brightness difference between drift slopes facing the light and those facing away. */
const DRIFT_LIGHT = 0.06;
/** Chance per pixel of a glittering snow crystal. */
export const SPARKLE_CHANCE = 0.006;

const clamp01 = (v: number) => Math.max(0, Math.min(1, v));

/** Brightness factor and blue tint (0..1) of a snow pixel at world (x, y). */
export function snowShade(x: number, y: number): { f: number; blue: number } {
  const drift = valueNoise(x, y, DRIFT_CELL, 801);
  const detail = valueNoise(x, y, 13, 802);
  // Lit when the drift rises towards the lower right (the slope faces the light).
  const slope = (drift.dx + drift.dy) * DRIFT_CELL * 0.5 + (detail.dx + detail.dy) * 13 * 0.2;
  // Wind ripples: faint diagonal lines that wander a little.
  const ripple = Math.sin((x * 0.55 + y * 0.2 + valueNoise(x, y, 30, 803).v * 9) * 0.8) * 0.012;
  const f = 1 + DRIFT_LIGHT * Math.max(-1, Math.min(1, slope)) + ripple + (hash2(x, y, 805) - 0.5) * 0.02;
  // The hollows between the drifts and the shaded slopes are slightly blue.
  return { f, blue: clamp01(-drift.v * 0.5 - slope * 0.5) };
}

/** Paints a snow tile: drifts, wind ripples and glittering crystals. */
export function snowPainter(snowColor = SNOW_COLOR): TilePainter {
  const [r, g, b] = hexToRgb(snowColor);
  return (_map, tileX, tileY, chunk, px0, py0) => {
    for (let ly = 0; ly < TILE_SIZE; ly++) {
      const y = tileY * TILE_SIZE + ly;
      for (let lx = 0; lx < TILE_SIZE; lx++) {
        const x = tileX * TILE_SIZE + lx;
        if (hash2(x, y, 804) < SPARKLE_CHANCE) {
          setPixel(chunk, px0 + lx, py0 + ly, 255, 255, 255);
          continue;
        }
        const { f, blue } = snowShade(x, y);
        setPixel(chunk, px0 + lx, py0 + ly, r * f * (1 - 0.07 * blue), g * f * (1 - 0.04 * blue), b * f);
      }
    }
  };
}

/** How much bare earth shows at world (x, y) on snowy ground: 0 (only snow) to 1. */
export function bareEarth(x: number, y: number): number {
  const p = valueNoise(x, y, 22, 811).v + valueNoise(x, y, 7, 812).v * 0.35;
  return clamp01((p - 0.5) / 0.2);
}

/** Paints a snowy ground tile: trodden snow with patches of bare earth and small pebbles. */
export function snowyGroundPainter(groundColor = SNOWY_GROUND_COLOR): TilePainter {
  const snow = hexToRgb(groundColor);
  const earth = hexToRgb(BARE_EARTH_COLOR);
  const pebble = hexToRgb(PEBBLE_COLOR);
  return (_map, tileX, tileY, chunk, px0, py0) => {
    for (let ly = 0; ly < TILE_SIZE; ly++) {
      const y = tileY * TILE_SIZE + ly;
      for (let lx = 0; lx < TILE_SIZE; lx++) {
        const x = tileX * TILE_SIZE + lx;
        const grain = 1 + (hash2(x, y, 813) - 0.5) * 0.1 + valueNoise(x, y, 9, 814).v * 0.03;
        if (hash2(x, y, 815) < 0.01) {
          setPixel(chunk, px0 + lx, py0 + ly, pebble[0] * grain, pebble[1] * grain, pebble[2] * grain);
          continue;
        }
        const t = bareEarth(x, y);
        const mix = (i: number) => (snow[i] + (earth[i] - snow[i]) * t) * grain;
        setPixel(chunk, px0 + lx, py0 + ly, mix(0), mix(1), mix(2));
      }
    }
  };
}

/** The mountain rises over this many tiles from its edge, then stays level. */
export const MOUNTAIN_RELIEF_TILES = 6;
/** Above this height (in tiles) the mountain is covered in snow; the snow line is uneven. */
export const SNOW_LINE = 5.8;
/** The mountain casts a shadow this far to the lower right (less than a tile). */
export const MOUNTAIN_SHADOW_OFFSET = 8;
const MOUNTAIN_SHADOW_SHADE = 0.62;

/** Slopes steeper than this (tiles of height per tile) are too steep for snow: bare stone. */
export const STEEP_SLOPE = 0.5;

/**
 * How much snow covers the mountain at world (x, y) with height `h` (tiles) and steepness
 * `slope`: 0 (bare stone) to 1. Snow lies above the snow line, but not on steep slopes.
 */
export function mountainSnow(x: number, y: number, h: number, slope = 0): number {
  const ragged = valueNoise(x, y, 14, 821).v * 0.6 + (hash2(x, y, 822) - 0.5) * 0.25;
  return clamp01((h + ragged - SNOW_LINE) / 0.6) * clamp01((STEEP_SLOPE - slope + ragged * 0.15) / 0.15);
}

const mountainSnowRgb = hexToRgb(MOUNTAIN_SNOW_COLOR);

const MOUNTAIN_RELIEF: ReliefStyle = {
  terrain: "snowyMountain",
  reliefTiles: MOUNTAIN_RELIEF_TILES,
  // Ridges and valleys of several sizes, turned so their grids do not line up.
  bumps: [
    { height: 2.5, cell: 140, seed: 823, angle: 0.5 },
    { height: 1.2, cell: 55, seed: 824, angle: 1.3 },
    { height: 0.25, cell: 24, seed: 825, angle: 2.2 },
  ],
  light: 0.5,
  tint: (pixels, k, x, y, h, slope) => {
    const t = mountainSnow(x, y, h, slope);
    if (t === 0) return;
    for (let c = 0; c < 3; c++) pixels[k + c] += (mountainSnowRgb[c] - pixels[k + c]) * t;
  },
};

/** Is there a snowy mountain tile close enough to a chunk to change any of its pixels? */
function mountainNear(map: GameMap, chunk: ChunkPixels, originX: number, originY: number): boolean {
  const tx0 = Math.floor((originX - DETAIL_REACH) / TILE_SIZE);
  const tx1 = Math.floor((originX + chunk.width + DETAIL_REACH) / TILE_SIZE);
  const ty0 = Math.floor((originY - DETAIL_REACH) / TILE_SIZE);
  const ty1 = Math.floor((originY + chunk.height + DETAIL_REACH) / TILE_SIZE);
  for (let ty = ty0; ty <= ty1; ty++) {
    for (let tx = tx0; tx <= tx1; tx++) if (terrainAt(map, tx, ty) === "snowyMountain") return true;
  }
  return false;
}

/**
 * Draws the snowy mountains into a chunk whose top-left corner is at world (originX, originY),
 * after the tiles are painted: the relief with its snow, the shadow on the terrain to the lower
 * right, and stone boulders sticking out over its edge (so the edge does not follow the tiles).
 * The same as drawSnowyMountainRelief followed by drawSnowyMountainDetails.
 */
export function drawSnowyMountains(map: GameMap, chunk: ChunkPixels, originX: number, originY: number): void {
  drawSnowyMountainRelief(map, chunk, originX, originY);
  drawSnowyMountainDetails(map, chunk, originX, originY);
}

/** The relief of the snowy mountains with its snow, on the mountain tiles only. */
export function drawSnowyMountainRelief(map: GameMap, chunk: ChunkPixels, originX: number, originY: number): void {
  if (mountainNear(map, chunk, originX, originY)) drawRelief(map, chunk, originX, originY, MOUNTAIN_RELIEF);
}

/** The shadow of the snowy mountains and the stone boulders along their edge. */
export function drawSnowyMountainDetails(map: GameMap, chunk: ChunkPixels, originX: number, originY: number): void {
  if (!mountainNear(map, chunk, originX, originY)) return;
  drawShadow(map, chunk, originX, originY, "snowyMountain", MOUNTAIN_SHADOW_OFFSET, MOUNTAIN_SHADOW_SHADE);
  const tx0 = Math.floor((originX - DETAIL_REACH) / TILE_SIZE);
  const tx1 = Math.floor((originX + chunk.width + DETAIL_REACH) / TILE_SIZE);
  const ty0 = Math.floor((originY - DETAIL_REACH) / TILE_SIZE);
  const ty1 = Math.floor((originY + chunk.height + DETAIL_REACH) / TILE_SIZE);
  const stone = hexToRgb(SNOWY_MOUNTAIN_STONE_COLOR);
  const boulders: Blob[] = [];
  for (let ty = ty0; ty <= ty1; ty++) {
    for (let tx = tx0; tx <= tx1; tx++) {
      const b = edgeBoulderAt(map, tx, ty, stone, "snowyMountain");
      if (b) boulders.push(b);
    }
  }
  boulders.sort((a, b) => a.y - b.y || a.x - b.x);
  for (const b of boulders) drawBlob(chunk, originX, originY, b, BOULDER_STYLE);
}
