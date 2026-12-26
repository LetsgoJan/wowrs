import { TILE_SIZE, terrainAt, type GameMap } from "@prymoris/shared";
import { blockNoise, bumpPhase, drawBlob, type Blob, type BlobStyle } from "./blobs";
import { hash2 } from "./grassTexture";
import { valueNoise } from "./rockTexture";
import { hexToRgb, setPixel, type ChunkPixels, type Rgb, type TilePainter } from "./terrainChunks";
import { visualTerrainAt } from "./terrainShape";

/**
 * Procedural textures of the moor. Everything is derived from the position.
 * - Heath: dark soil with low, soft cushions of heather in muted purple, grey-green and brown.
 * - Bog: dark peat with moss, black pools and white cotton grass, so it is clear that it is wet.
 * Both are walkable. The cushions have a faint shadow and no outline, so they do not look like something that blocks.
 */

/** The colors of the low-detail map: roughly what the textures look like from far away. */
export const HEATH_COLOR = "#68594f";
export const BOG_COLOR = "#453b2a";

const SOIL_COLORS: readonly [Rgb, Rgb] = [hexToRgb("#4d5a35"), hexToRgb("#5f4a3c")];
const HEATHER_COLORS: readonly Rgb[] = ["#75616c", "#7f6b74", "#665763", "#62643f", "#6d6a4a", "#6b5d4c"].map(hexToRgb);
const BLOSSOM_COLOR = hexToRgb("#9c8492");

/** Paints a heath tile: the soil between the heather, from greenish to brown. */
export function heathPainter(): TilePainter {
  const [green, brown] = SOIL_COLORS;
  return (_map, tileX, tileY, chunk, px0, py0) => {
    for (let ly = 0; ly < TILE_SIZE; ly++) {
      const y = tileY * TILE_SIZE + ly;
      for (let lx = 0; lx < TILE_SIZE; lx++) {
        const x = tileX * TILE_SIZE + lx;
        const t = Math.max(0, Math.min(1, 0.5 + valueNoise(x, y, 24, 951).v * 0.6));
        const f = 1 + (hash2(x, y, 952) - 0.5) * 0.12;
        const mix = (i: number) => (green[i] + (brown[i] - green[i]) * t) * f;
        setPixel(chunk, px0 + lx, py0 + ly, mix(0), mix(1), mix(2));
      }
    }
  };
}

const PEAT = hexToRgb("#4a3a29");
const PEAT_EDGE = hexToRgb("#33271d");
const POOL = hexToRgb("#1f2422");
const POOL_SHINE = hexToRgb("#4a5a5c");
const GREEN_MOSS = hexToRgb("#74803c");
const RED_MOSS = hexToRgb("#6f5240");
/** Pools lie where bogWater is above this; just below it is their dark edge. */
const POOL_LEVEL = 0.32;
const EDGE_LEVEL = 0.25;

/** How wet the bog is at world (x, y): above POOL_LEVEL there is a pool. */
export function bogWater(x: number, y: number): number {
  return valueNoise(x, y, 40, 953).v + valueNoise(x, y, 15, 954).v * 0.3;
}

export const isPool = (x: number, y: number) => bogWater(x, y) > POOL_LEVEL;

/** Paints a bog tile: peat, cushions of green and red moss, and black pools with a shine. */
export function bogPainter(): TilePainter {
  return (_map, tileX, tileY, chunk, px0, py0) => {
    for (let ly = 0; ly < TILE_SIZE; ly++) {
      const y = tileY * TILE_SIZE + ly;
      for (let lx = 0; lx < TILE_SIZE; lx++) {
        const x = tileX * TILE_SIZE + lx;
        const water = bogWater(x, y);
        let color = PEAT;
        let f = 1;
        if (water > POOL_LEVEL) color = valueNoise(x + y * 0.5, y * 2, 18, 955).v > 0.45 ? POOL_SHINE : POOL;
        else if (water > EDGE_LEVEL) color = PEAT_EDGE;
        else {
          const moss = valueNoise(x, y, 22, 956).v;
          color = moss > 0.2 ? GREEN_MOSS : moss < -0.45 ? RED_MOSS : PEAT;
          f = (1 + valueNoise(x, y, 7, 957).v * 0.12) * (1 + (hash2(x, y, 958) - 0.5) * 0.14);
        }
        setPixel(chunk, px0 + lx, py0 + ly, color[0] * f, color[1] * f, color[2] * f);
      }
    }
  };
}

/** Heather: at most one cushion per cell of this size (world units). */
const HEATHER_CELL = 9;
const HEATHER_MIN_RADIUS = 4;
const HEATHER_MAX_RADIUS = 7;
const HEATHER_STYLE: BlobStyle = {
  bumpiness: 0.15,
  shadowOffset: 1,
  shadowShade: 0.8,
  light: 0.16,
  rimShade: 0.94,
  noise: blockNoise(1, 0.08, 959),
};

/** The cushion of heather in a cell, or null: some places are bare. */
export function heatherAt(map: GameMap, cellX: number, cellY: number): Blob | null {
  const r = (n: number) => hash2(cellX, cellY, 960 + n);
  const x = cellX * HEATHER_CELL + Math.floor(r(0) * HEATHER_CELL);
  const y = cellY * HEATHER_CELL + Math.floor(r(1) * HEATHER_CELL);
  if (terrainAt(map, Math.floor(x / TILE_SIZE), Math.floor(y / TILE_SIZE)) !== "heath") return null;
  if (valueNoise(x, y, 44, 966).v < -0.38 || visualTerrainAt(map, x, y) !== "heath") return null;
  return {
    x,
    y,
    radius: HEATHER_MIN_RADIUS + Math.floor(r(2) * (HEATHER_MAX_RADIUS - HEATHER_MIN_RADIUS + 1)),
    color: HEATHER_COLORS[Math.floor(r(3) * HEATHER_COLORS.length)],
    bumpPhase: bumpPhase(r(4)),
    bumps: 3 + Math.floor(r(5) * 3),
  };
}

/** Cotton grass: at most one clump per cell of this size, with this chance. */
const COTTON_CELL = 12;
const COTTON_CHANCE = 0.45;
const COTTON_HEIGHT = 7;
const STEM_COLOR = hexToRgb("#7d7a4c");
const COTTON_COLOR = hexToRgb("#efe9dc");

/** The foot of the clump of cotton grass in a cell, or null: it stands on the bog, but not in a pool. */
export function cottonGrassAt(map: GameMap, cellX: number, cellY: number): { x: number; y: number } | null {
  if (hash2(cellX, cellY, 970) > COTTON_CHANCE) return null;
  const x = cellX * COTTON_CELL + Math.floor(hash2(cellX, cellY, 971) * COTTON_CELL);
  const y = cellY * COTTON_CELL + Math.floor(hash2(cellX, cellY, 972) * COTTON_CELL);
  if (terrainAt(map, Math.floor(x / TILE_SIZE), Math.floor(y / TILE_SIZE)) !== "bog" || bogWater(x, y) > EDGE_LEVEL) return null;
  return visualTerrainAt(map, x, y) === "bog" ? { x, y } : null;
}

/** How far a plant reaches from its middle or foot, with its shadow. */
const PLANT_REACH = 12;

/** Draws the heather and the cotton grass of a chunk whose top-left corner is at world (originX, originY). They hang a little over the edge of their terrain. */
export function drawMoorPlants(map: GameMap, chunk: ChunkPixels, originX: number, originY: number): void {
  const { width, height } = chunk;
  const put = (x: number, y: number, [r, g, b]: Rgb) => {
    const lx = x - originX;
    const ly = y - originY;
    if (lx >= 0 && ly >= 0 && lx < width && ly < height) setPixel(chunk, lx, ly, r, g, b);
  };
  /** Every cell of this size with a plant that can reach the chunk, from top to bottom. */
  const cells = (size: number, draw: (cellX: number, cellY: number) => void) => {
    for (let cellY = Math.floor((originY - PLANT_REACH) / size); cellY * size < originY + height + PLANT_REACH; cellY++) {
      for (let cellX = Math.floor((originX - PLANT_REACH) / size); cellX * size < originX + width + PLANT_REACH; cellX++) draw(cellX, cellY);
    }
  };
  cells(HEATHER_CELL, (cellX, cellY) => {
    const bush = heatherAt(map, cellX, cellY);
    if (!bush) return;
    drawBlob(chunk, originX, originY, bush, HEATHER_STYLE);
    for (let n = 0; n < 4; n++) {
      const part = (seed: number) => Math.round((hash2(bush.x + n, bush.y, seed) - 0.5) * bush.radius * 1.4);
      put(bush.x + part(967), bush.y + part(968), BLOSSOM_COLOR);
    }
  });
  cells(COTTON_CELL, (cellX, cellY) => {
    const foot = cottonGrassAt(map, cellX, cellY);
    if (!foot) return;
    for (const stem of [-1, 0, 1]) {
      const x = foot.x + stem * 3;
      for (let k = 0; k < COTTON_HEIGHT; k++) put(x + Math.round((stem * 2 * k) / COTTON_HEIGHT), foot.y - k, STEM_COLOR);
      const top = x + stem * 2;
      for (const [dx, dy] of [[0, 0], [1, 0], [0, -1], [1, -1]]) put(top + dx, foot.y - COTTON_HEIGHT + dy, COTTON_COLOR);
    }
  });
}
