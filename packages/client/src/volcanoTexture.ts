import { TILE_SIZE, terrainAt, type GameMap, type Terrain } from "@prymoris/shared";
import { drawBlob, type Blob } from "./blobs";
import { hash2 } from "./grassTexture";
import { BOULDER_STYLE, DETAIL_REACH, drawRelief, drawShadow, edgeBoulderAt, valueNoise, type ReliefStyle } from "./rockTexture";
import { hexToRgb, setPixel, type Rgb, type TilePainter } from "./terrainChunks";

/**
 * Procedural textures of the ground and the volcanic land. Everything is derived from the position.
 * - Ground: earthy brown with soft patches, a fine grain and small pebbles.
 * - Hot floor: dark charred rock with thin, dimly glowing red cracks.
 * - Super hot floor: warmer rock with wide, bright orange glowing cracks and embers, so it is
 *   clearly more dangerous than the hot floor.
 * - Lava: flowing orange and yellow molten rock with bright veins and floating dark crust plates
 *   with glowing rims.
 * - Volcanoes: raised masses like the rock (see drawVolcanoes): the inactive volcano dark basalt
 *   with grey ash on top, the active volcano red-brown rock with glowing lava veins.
 * Ground, hot floor, super hot floor and lava are drawn flat, in the drawn shape of the terrain
 * (see terrainShape).
 */

export const GROUND_COLOR = "#7a6236";
export const HOT_FLOOR_COLOR = "#2e2220";
export const SUPER_HOT_FLOOR_COLOR = "#3d1d15";
export const LAVA_COLOR = "#e0561a";
export const INACTIVE_VOLCANO_COLOR = "#3a302b";
export const ACTIVE_VOLCANO_COLOR = "#4a2620";

const PEBBLE_LIGHT: Rgb = [154, 133, 96];
const PEBBLE_DARK: Rgb = [84, 66, 36];
const HOT_GLOW: Rgb = [138, 34, 14];
const SUPER_HOT_GLOW: Rgb = [255, 106, 26];
const EMBER: Rgb = [255, 194, 74];
const LAVA_DARK: Rgb = [178, 40, 8];
const LAVA_BRIGHT: Rgb = [255, 176, 32];
const LAVA_VEIN: Rgb = [255, 241, 160];
const CRUST: Rgb = [58, 20, 8];
const ASH: Rgb = [112, 104, 98];
const VOLCANO_GLOW: Rgb = [255, 90, 20];

export const EMBER_CHANCE = 0.004;

const clamp01 = (v: number) => Math.max(0, Math.min(1, v));
const mix = (a: Rgb, b: Rgb, t: number, f = 1): Rgb => [
  (a[0] + (b[0] - a[0]) * t) * f,
  (a[1] + (b[1] - a[1]) * t) * f,
  (a[2] + (b[2] - a[2]) * t) * f,
];

/** Paints every pixel of a tile with the color `color(x, y)` gives for its world position. */
function pixelPainter(color: (x: number, y: number) => Rgb): TilePainter {
  return (_map, tileX, tileY, chunk, px0, py0) => {
    for (let ly = 0; ly < TILE_SIZE; ly++) {
      const y = tileY * TILE_SIZE + ly;
      for (let lx = 0; lx < TILE_SIZE; lx++) {
        const [r, g, b] = color(tileX * TILE_SIZE + lx, y);
        setPixel(chunk, px0 + lx, py0 + ly, r, g, b);
      }
    }
  };
}

/** Paints a ground tile: earthy brown with patches, grain and pebbles. */
export function groundPainter(groundColor = GROUND_COLOR): TilePainter {
  const base = hexToRgb(groundColor);
  return pixelPainter((x, y) => {
    const r = hash2(x, y, 1001);
    if (r < 0.004) return PEBBLE_LIGHT;
    if (r < 0.008) return PEBBLE_DARK;
    const f = 1 + valueNoise(x, y, 30, 1002).v * 0.06 + valueNoise(x, y, 9, 1003).v * 0.03 + (hash2(x, y, 1004) - 0.5) * 0.1;
    return mix(base, base, 0, f);
  });
}

/** How strongly the crack network glows at world (x, y): 0 to 1; `width` sets how wide the cracks are. */
export function crackGlow(x: number, y: number, width: number): number {
  // Cracks where a wavy noise crosses zero: a network of thin lines between irregular plates.
  const v = valueNoise(x, y, 26, 1011).v + valueNoise(x, y, 10, 1012).v * 0.3;
  return clamp01(1 - Math.abs(v) / width);
}

/** Paints a hot floor tile: dark charred rock with thin, dimly glowing cracks. */
export function hotFloorPainter(floorColor = HOT_FLOOR_COLOR): TilePainter {
  const base = hexToRgb(floorColor);
  return pixelPainter((x, y) => {
    const f = 1 + valueNoise(x, y, 14, 1013).v * 0.08 + (hash2(x, y, 1014) - 0.5) * 0.1;
    return mix(base, HOT_GLOW, crackGlow(x, y, 0.06) * 0.8, f);
  });
}

/** Paints a super hot floor tile: warm rock with wide, bright glowing cracks and embers. */
export function superHotFloorPainter(floorColor = SUPER_HOT_FLOOR_COLOR): TilePainter {
  const base = hexToRgb(floorColor);
  return pixelPainter((x, y) => {
    if (hash2(x, y, 1015) < EMBER_CHANCE) return EMBER;
    const f = 1 + valueNoise(x, y, 14, 1013).v * 0.08 + (hash2(x, y, 1014) - 0.5) * 0.1;
    // A bright core in the crack with a soft glow around it.
    const glow = Math.max(crackGlow(x, y, 0.1), crackGlow(x, y, 0.3) * 0.35);
    return mix(base, SUPER_HOT_GLOW, glow, f);
  });
}

/** Paints a lava tile: flowing molten rock with bright veins and dark crust plates. */
export function lavaPainter(): TilePainter {
  return pixelPainter((x, y) => {
    // Stretched noise, so the lava seems to flow (slanting down to the right).
    const u = x * 0.8 + y * 0.35;
    const w = y * 1.1 - x * 0.2;
    const crust = valueNoise(u, w, 24, 1021).v;
    if (crust > 0.5) return mix(CRUST, CRUST, 0, 1 + (hash2(x, y, 1022) - 0.5) * 0.2);
    const heat = clamp01(0.5 + valueNoise(u, w, 30, 1023).v * 0.6 + valueNoise(u, w, 11, 1024).v * 0.25);
    let c = mix(LAVA_DARK, LAVA_BRIGHT, heat);
    const vein = clamp01(1 - Math.abs(valueNoise(u, w, 16, 1025).v) / 0.07);
    c = mix(c, LAVA_VEIN, vein * 0.8);
    // The molten rock right around a crust plate glows brighter.
    return mix(c, LAVA_VEIN, clamp01((crust - 0.38) / 0.12) * 0.6);
  });
}

/** The volcanoes rise over this many tiles from their edge, then stay level. */
export const VOLCANO_RELIEF_TILES = 5;
const VOLCANO_SHADOW_OFFSET = 7;
const VOLCANO_SHADOW_SHADE = 0.6;
const VOLCANO_BUMPS: ReliefStyle["bumps"] = [
  { height: 2, cell: 120, seed: 1031, angle: 0.7 },
  { height: 0.8, cell: 45, seed: 1032, angle: 1.9 },
  { height: 0.2, cell: 18, seed: 1033, angle: 2.8 },
];

/** How much grey ash covers the inactive volcano at world (x, y) with height `h` (tiles): 0 to 1. */
export function volcanoAsh(x: number, y: number, h: number): number {
  const ragged = valueNoise(x, y, 16, 1034).v * 0.8 + (hash2(x, y, 1035) - 0.5) * 0.3;
  return clamp01((h + ragged - 4.8) / 1) * 0.6;
}

/** How strongly a lava vein glows on the active volcano at world (x, y): 0 to 1. */
export function volcanoVein(x: number, y: number): number {
  // Veins only run through some parts of the volcano.
  const where = clamp01((valueNoise(x, y, 90, 1038).v - 0.1) / 0.25);
  if (where === 0) return 0;
  const v = valueNoise(x, y, 40, 1036).v + valueNoise(x, y, 14, 1037).v * 0.3;
  return clamp01(1 - Math.abs(v) / 0.1) * where;
}

const INACTIVE_RELIEF: ReliefStyle = {
  terrain: "inactiveVolcano",
  reliefTiles: VOLCANO_RELIEF_TILES,
  bumps: VOLCANO_BUMPS,
  light: 0.45,
  tint: (pixels, k, x, y, h) => {
    const t = volcanoAsh(x, y, h);
    for (let c = 0; c < 3; c++) pixels[k + c] += (ASH[c] - pixels[k + c]) * t;
  },
};

const ACTIVE_RELIEF: ReliefStyle = {
  terrain: "activeVolcano",
  reliefTiles: VOLCANO_RELIEF_TILES,
  bumps: VOLCANO_BUMPS,
  light: 0.45,
  // The veins are drawn after the light (see drawVolcanoes), so they glow on the dark side too.
};

type Chunk = { width: number; height: number; pixels: Uint8ClampedArray<ArrayBuffer> };

/** The volcano terrains close enough to a chunk to change any of its pixels. */
function volcanoesNear(map: GameMap, chunk: Chunk, originX: number, originY: number): Set<Terrain> {
  const tx0 = Math.floor((originX - DETAIL_REACH) / TILE_SIZE);
  const tx1 = Math.floor((originX + chunk.width + DETAIL_REACH) / TILE_SIZE);
  const ty0 = Math.floor((originY - DETAIL_REACH) / TILE_SIZE);
  const ty1 = Math.floor((originY + chunk.height + DETAIL_REACH) / TILE_SIZE);
  const present = new Set<Terrain>();
  for (let ty = ty0; ty <= ty1; ty++) {
    for (let tx = tx0; tx <= tx1; tx++) {
      const t = terrainAt(map, tx, ty);
      if (t === "inactiveVolcano" || t === "activeVolcano") present.add(t);
    }
  }
  return present;
}

const VOLCANOES = [
  ["inactiveVolcano", INACTIVE_RELIEF, INACTIVE_VOLCANO_COLOR],
  ["activeVolcano", ACTIVE_RELIEF, ACTIVE_VOLCANO_COLOR],
] as const;

/**
 * Draws the volcanoes into a chunk whose top-left corner is at world (originX, originY), after
 * the tiles are painted: their relief (with ash on the inactive one and glowing veins on the
 * active one), their shadow on the terrain to the lower right, and boulders along their edge.
 * The same as drawVolcanoReliefs followed by drawVolcanoDetails.
 */
export function drawVolcanoes(map: GameMap, chunk: Chunk, originX: number, originY: number): void {
  drawVolcanoReliefs(map, chunk, originX, originY);
  drawVolcanoDetails(map, chunk, originX, originY);
}

/** The relief of the volcanoes, with the ash and the glowing veins, on the volcano tiles only. */
export function drawVolcanoReliefs(map: GameMap, chunk: Chunk, originX: number, originY: number): void {
  const present = volcanoesNear(map, chunk, originX, originY);
  for (const [terrain, style] of VOLCANOES) {
    if (!present.has(terrain)) continue;
    drawRelief(map, chunk, originX, originY, style);
    if (terrain === "activeVolcano") drawVeins(map, chunk, originX, originY);
  }
}

/** The shadows of the volcanoes and the boulders along their edge. */
export function drawVolcanoDetails(map: GameMap, chunk: Chunk, originX: number, originY: number): void {
  const present = volcanoesNear(map, chunk, originX, originY);
  const tx0 = Math.floor((originX - DETAIL_REACH) / TILE_SIZE);
  const tx1 = Math.floor((originX + chunk.width + DETAIL_REACH) / TILE_SIZE);
  const ty0 = Math.floor((originY - DETAIL_REACH) / TILE_SIZE);
  const ty1 = Math.floor((originY + chunk.height + DETAIL_REACH) / TILE_SIZE);
  for (const [terrain, , color] of VOLCANOES) {
    if (!present.has(terrain)) continue;
    drawShadow(map, chunk, originX, originY, terrain, VOLCANO_SHADOW_OFFSET, VOLCANO_SHADOW_SHADE);
    const rgb = hexToRgb(color);
    const boulders: Blob[] = [];
    for (let ty = ty0; ty <= ty1; ty++) {
      for (let tx = tx0; tx <= tx1; tx++) {
        const b = edgeBoulderAt(map, tx, ty, rgb, terrain);
        if (b) boulders.push(b);
      }
    }
    boulders.sort((a, b) => a.y - b.y || a.x - b.x);
    for (const b of boulders) drawBlob(chunk, originX, originY, b, BOULDER_STYLE);
  }
}

/** Glowing lava veins over the active volcano tiles of a chunk. */
function drawVeins(map: GameMap, chunk: Chunk, originX: number, originY: number): void {
  const { width, height, pixels } = chunk;
  for (let ly = 0; ly < height; ly++) {
    const y = originY + ly;
    const ty = Math.floor(y / TILE_SIZE);
    for (let lx = 0; lx < width; lx++) {
      const x = originX + lx;
      if (terrainAt(map, Math.floor(x / TILE_SIZE), ty) !== "activeVolcano") continue;
      const t = volcanoVein(x, y);
      if (t === 0) continue;
      const k = (ly * width + lx) * 4;
      for (let c = 0; c < 3; c++) pixels[k + c] += (VOLCANO_GLOW[c] - pixels[k + c]) * t * 0.9;
    }
  }
}
