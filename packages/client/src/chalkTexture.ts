import { TILE_SIZE, terrainAt, type GameMap, type Terrain } from "@prymoris/shared";
import { blobReach, drawBlob } from "./blobs";
import { hash2 } from "./grassTexture";
import { BOULDER_MAX_RADIUS, BOULDER_STYLE, drawShadow, edgeBoulderAt, valueNoise } from "./rockTexture";
import { hexToRgb, setPixel, type ChunkPixels, type TilePainter } from "./terrainChunks";
import { chamferDistance } from "./terrainDepth";
import { visualTerrainAt } from "./terrainShape";

/**
 * Chalk cliffs: a white wall that drops from the land to the beach. Which side is the beach follows from the terrain
 * next to it: the wall has an edge of grass at the top, layers that run along it, cracks that run down it, white boulders
 * at its foot and a shadow. Everything is derived from the position.
 */

export const CHALK_COLOR = "#ece8dc";
const CRACK_COLOR = hexToRgb("#a7a294");
const LIP_COLOR = hexToRgb("#2f5526");
const BOULDER_COLOR = hexToRgb("#ded9cb");

/** The beach side of a cliff. */
const LOW: ReadonlySet<Terrain> = new Set<Terrain>(["sand", "shingle", "dune", "shallowWater", "water"]);
/** Tiles this far away still count for how high a place on the cliff is. */
const REACH = 9;
const SHADOW_OFFSET = 9;
const SHADOW_SHADE = 0.67;
/** The edge of grass at the top is about this wide (tiles). */
const LIP = 0.3;
/** Tiles between two layers. */
const LAYER = 1.6;

/** Paints a chalk tile flat: drawChalkCliffs draws the wall over it. */
export function chalkPainter(chalkColor = CHALK_COLOR): TilePainter {
  const [r, g, b] = hexToRgb(chalkColor);
  return (_map, tileX, tileY, chunk, px0, py0) => {
    for (let ly = 0; ly < TILE_SIZE; ly++) {
      for (let lx = 0; lx < TILE_SIZE; lx++) {
        const f = 1 + (hash2(tileX * TILE_SIZE + lx, tileY * TILE_SIZE + ly, 941) - 0.5) * 0.04;
        setPixel(chunk, px0 + lx, py0 + ly, r * f, g * f, b * f);
      }
    }
  };
}

/** How far (tiles) places in a block of tiles are from the beach and from the land above, at world (x, y). */
function cliffDistances(map: GameMap, tx0: number, ty0: number, cols: number, rows: number) {
  const w = cols + 2 * REACH;
  const h = rows + 2 * REACH;
  const low = new Float32Array(w * h);
  const high = new Float32Array(w * h);
  for (let j = 0; j < h; j++) {
    for (let i = 0; i < w; i++) {
      const t = terrainAt(map, tx0 - REACH + i, ty0 - REACH + j);
      low[j * w + i] = t !== null && LOW.has(t) ? 0 : Infinity;
      high[j * w + i] = t !== null && t !== "chalkCliff" && !LOW.has(t) ? 0 : Infinity;
    }
  }
  chamferDistance(low, w, h);
  chamferDistance(high, w, h);
  const at = (grid: Float32Array, x: number, y: number) => {
    const u = x / TILE_SIZE - 0.5 - tx0 + REACH;
    const v = y / TILE_SIZE - 0.5 - ty0 + REACH;
    const i = Math.floor(u);
    const j = Math.floor(v);
    const value = (k: number) => Math.min(REACH, grid[k]);
    const k = j * w + i;
    const top = value(k) + (value(k + 1) - value(k)) * (u - i);
    const bottom = value(k + w) + (value(k + w + 1) - value(k + w)) * (u - i);
    return top + (bottom - top) * (v - j);
  };
  return { toBeach: (x: number, y: number) => at(low, x, y), toLand: (x: number, y: number) => at(high, x, y) };
}

/** The white boulder at the foot of the cliff on this tile, if there is one: only on the side of the beach. */
export function cliffBoulderAt(map: GameMap, tileX: number, tileY: number) {
  if (terrainAt(map, tileX, tileY) !== "chalkCliff" || hash2(tileX, tileY, 945) > 0.6) return null;
  for (let dy = -1; dy <= 1; dy++) {
    for (let dx = -1; dx <= 1; dx++) {
      const t = terrainAt(map, tileX + dx, tileY + dy);
      if (t !== null && t !== "chalkCliff" && !LOW.has(t)) return null;
    }
  }
  const boulder = edgeBoulderAt(map, tileX, tileY, BOULDER_COLOR, "chalkCliff");
  return boulder && { ...boulder, radius: Math.max(3, boulder.radius - 2) };
}

/**
 * Draws the chalk cliffs of a chunk whose top-left corner is at world (originX, originY), after the cut corners: the
 * wall itself, its shadow on the terrain to the lower right and the boulders at its foot.
 */
export function drawChalkCliffs(map: GameMap, chunk: ChunkPixels, originX: number, originY: number): void {
  const { width, height, pixels } = chunk;
  const reach = Math.ceil((blobReach(BOULDER_MAX_RADIUS, BOULDER_STYLE.bumpiness) + SHADOW_OFFSET) / TILE_SIZE);
  const tx0 = Math.floor(originX / TILE_SIZE) - reach;
  const ty0 = Math.floor(originY / TILE_SIZE) - reach;
  const cols = Math.ceil(width / TILE_SIZE) + 2 * reach + 1;
  const rows = Math.ceil(height / TILE_SIZE) + 2 * reach + 1;
  let any = false;
  for (let j = 0; j < rows && !any; j++) for (let i = 0; i < cols && !any; i++) any = terrainAt(map, tx0 + i, ty0 + j) === "chalkCliff";
  if (!any) return;

  const { toBeach, toLand } = cliffDistances(map, tx0, ty0, cols, rows);
  /** Per tile of the block: is it chalk, or next to it (then a cut corner of it can be)? */
  const near = new Uint8Array(cols * rows);
  for (let j = 0; j < rows; j++) {
    for (let i = 0; i < cols; i++) {
      near[j * cols + i] = [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => terrainAt(map, tx0 + i + dx, ty0 + j + dy) === "chalkCliff") ? 1 : 0;
    }
  }
  for (let ly = 0; ly < height; ly++) {
    const y = originY + ly;
    const row = (Math.floor(y / TILE_SIZE) - ty0) * cols;
    for (let lx = 0; lx < width; lx++) {
      const x = originX + lx;
      if (!near[row + Math.floor(x / TILE_SIZE) - tx0] || visualTerrainAt(map, x, y) !== "chalkCliff") continue;
      const k = (ly * width + lx) * 4;
      const beach = toBeach(x, y);
      const land = toLand(x, y);
      if (land < 0.5 + LIP + valueNoise(x, y, 9, 942).v * 0.2 && beach > 1) {
        [pixels[k], pixels[k + 1], pixels[k + 2]] = LIP_COLOR;
        continue;
      }
      // The direction down the wall, for the light and for the cracks.
      const downX = toBeach(x - 5, y) - toBeach(x + 5, y);
      const downY = toBeach(x, y - 5) - toBeach(x, y + 5);
      const length = Math.hypot(downX, downY) || 1;
      // The foot of the wall below this place: what is above the same foot is alike, so streaks and cracks run down.
      const footX = x + (downX / length) * beach * TILE_SIZE;
      const footY = y + (downY / length) * beach * TILE_SIZE;
      const streak = valueNoise(footX, footY, 11, 943).v + valueNoise(footX, footY, 5, 944).v * 0.4;
      // A wall that faces the lower right is in the shade; the foot is a little darker than the top.
      let f = 1 - 0.07 * ((downX + downY) / length) - 0.12 * (land / (land + beach)) + streak * 0.08;
      const layer = beach + valueNoise(x, y, 30, 946).v * 0.5;
      if (((layer % LAYER) + LAYER) % LAYER < 0.15) f *= 0.84;
      const crack = streak < -0.72;
      for (let c = 0; c < 3; c++) pixels[k + c] = crack ? CRACK_COLOR[c] : pixels[k + c] * f;
    }
  }

  drawShadow(map, chunk, originX, originY, "chalkCliff", SHADOW_OFFSET, SHADOW_SHADE);
  for (let j = 0; j < rows; j++) {
    for (let i = 0; i < cols; i++) {
      const boulder = cliffBoulderAt(map, tx0 + i, ty0 + j);
      if (boulder) drawBlob(chunk, originX, originY, boulder, BOULDER_STYLE);
    }
  }
}
