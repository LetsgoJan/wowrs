import { TILE_SIZE, terrainAt, type GameMap, type Terrain } from "@prymoris/shared";
import { blobReach, blockNoise, bumpPhase, drawBlob, type Blob, type BlobStyle } from "./blobs";
import { hash2 } from "./grassTexture";
import { hexToRgb, setPixel, type ChunkPixels, type Rgb, type TilePainter } from "./terrainChunks";
import { terrainDepthGrid } from "./terrainDepth";
import { visualTerrainAt } from "./terrainShape";

/**
 * Procedural rock: grey stone with blotches, drawn as a raised mass. The height grows with
 * the distance to the edge of the rock (up to ROCK_RELIEF_TILES) plus gentle bumps, and is
 * lit from the upper left, like the trees. Everything is derived from the position.
 */

/** Smooth noise: random values on a grid of `cell` pixels, interpolated. Value in [-1, 1] and its derivatives per pixel. */
export function valueNoise(x: number, y: number, cell: number, seed: number): { v: number; dx: number; dy: number } {
  const gx = x / cell;
  const gy = y / cell;
  const ix = Math.floor(gx);
  const iy = Math.floor(gy);
  const fx = gx - ix;
  const fy = gy - iy;
  // Smoothstep and its derivative.
  const sx = fx * fx * (3 - 2 * fx);
  const sy = fy * fy * (3 - 2 * fy);
  const dsx = 6 * fx * (1 - fx);
  const dsy = 6 * fy * (1 - fy);
  const a = hash2(ix, iy, seed) * 2 - 1;
  const b = hash2(ix + 1, iy, seed) * 2 - 1;
  const c = hash2(ix, iy + 1, seed) * 2 - 1;
  const d = hash2(ix + 1, iy + 1, seed) * 2 - 1;
  const top = a + (b - a) * sx;
  const bottom = c + (d - c) * sx;
  return {
    v: top + (bottom - top) * sy,
    dx: (((b - a) + (d - c - b + a) * sy) * dsx) / cell,
    dy: ((bottom - top) * dsy) / cell,
  };
}

/** Paints a rock tile: the rock color with soft blotches and a fine grain. */
export function rockPainter(rockColor: string): TilePainter {
  const [r, g, b] = hexToRgb(rockColor);
  return (_map, tileX, tileY, chunk, px0, py0) => {
    for (let ly = 0; ly < TILE_SIZE; ly++) {
      const y = tileY * TILE_SIZE + ly;
      for (let lx = 0; lx < TILE_SIZE; lx++) {
        const x = tileX * TILE_SIZE + lx;
        const blotch = valueNoise(x, y, 12, 31).v * 0.07 + valueNoise(x, y, 5, 32).v * 0.04;
        const grain = (hash2(x, y, 33) - 0.5) * 0.08;
        const f = 1 + blotch + grain;
        setPixel(chunk, px0 + lx, py0 + ly, r * f, g * f, b * f);
      }
    }
  };
}

/** The height of the rock grows over this many tiles from its edge, then stays level. */
export const ROCK_RELIEF_TILES = 4;
/** Gentle bumps on top of the height (in tiles), with this size (pixels). */
const BUMP_HEIGHT = 0.6;
const BUMP_CELL = 40;
/** Brightness difference between slopes facing the light and slopes facing away. */
const ROCK_LIGHT = 0.4;
/** The relief light is computed per block of this many pixels square (a divisor of TILE_SIZE). */
const RELIEF_BLOCK = 2;

/** A tile next to an area of `terrain` that is not part of it (outside the map does not count). */
const isOpen = (map: GameMap, tileX: number, tileY: number, terrain: Terrain) => {
  const t = terrainAt(map, tileX, tileY);
  return t !== null && t !== terrain;
};

/**
 * Distance (in tiles) from the center of a tile to the edge of the rock (about: the distance
 * to the center of the nearest walkable tile minus half a tile), at most
 * ROCK_RELIEF_TILES; 0 for tiles that are not rock. Outside the map counts as rock.
 */
export function rockDepth(map: GameMap, tileX: number, tileY: number): number {
  return rockDepthGrid(map, tileX, tileY, 1, 1)[0];
}

/** rockDepth for a block of cols x rows tiles starting at tile (tx0, ty0), row by row. */
export function rockDepthGrid(map: GameMap, tx0: number, ty0: number, cols: number, rows: number): Float32Array {
  return terrainDepthGrid(map, "rock", ROCK_RELIEF_TILES, tx0, ty0, cols, rows);
}

/** How a raised terrain (rock, snowy mountains) is lit by drawRelief. */
export interface ReliefStyle {
  terrain: Terrain;
  /** The height grows over this many tiles from the edge, then stays level. */
  reliefTiles: number;
  /**
   * Bumps on top of the height: layers of smooth noise of `height` tiles, with cells of `cell`
   * pixels, turned by `angle` (radians) so the grids of the layers do not line up.
   */
  bumps: readonly { height: number; cell: number; seed: number; angle?: number }[];
  /** Brightness difference between slopes facing the light and slopes facing away. */
  light: number;
  /**
   * Optional: recolors the pixel at index k (world position x, y) before it is lit, given the
   * height there in tiles (0 at the edge, up to about reliefTiles plus the bump heights) and the
   * steepness of the slope (tiles of height per tile).
   */
  tint?: (pixels: Uint8ClampedArray, k: number, x: number, y: number, height: number, slope: number) => void;
}

const ROCK_RELIEF: ReliefStyle = {
  terrain: "rock",
  reliefTiles: ROCK_RELIEF_TILES,
  bumps: [{ height: BUMP_HEIGHT, cell: BUMP_CELL, seed: 34 }],
  light: ROCK_LIGHT,
};

/**
 * Lights the rock pixels of a chunk whose top-left corner is at world (originX, originY)
 * according to the slope of the rock: slopes facing the upper left get lighter, slopes facing
 * the lower right darker. Pixels of other terrain are left alone.
 */
export function drawRockRelief(map: GameMap, chunk: ChunkPixels, originX: number, originY: number): void {
  drawRelief(map, chunk, originX, originY, ROCK_RELIEF);
}

/**
 * Draws the pixels of `style.terrain` in a chunk whose top-left corner is at world
 * (originX, originY) as a raised mass: the height grows with the distance to its edge, plus
 * gentle bumps, and slopes facing the upper left get lighter, slopes facing the lower right
 * darker. Pixels of other terrain are left alone.
 */
export function drawRelief(map: GameMap, chunk: ChunkPixels, originX: number, originY: number, style: ReliefStyle): void {
  const { width, height, pixels } = chunk;
  // Depth per tile center, blurred over 3 x 3 tiles, with a margin of 2 tiles around the chunk.
  const M = 2;
  const tx0 = Math.floor(originX / TILE_SIZE) - M;
  const ty0 = Math.floor(originY / TILE_SIZE) - M;
  const cols = Math.ceil(width / TILE_SIZE) + 2 * M + 1;
  const rows = Math.ceil(height / TILE_SIZE) + 2 * M + 1;
  const raw = terrainDepthGrid(map, style.terrain, style.reliefTiles, tx0 - 1, ty0 - 1, cols + 2, rows + 2);
  if (!raw.some((d) => d > 0)) return;
  const depth = new Float32Array(cols * rows);
  for (let j = 0; j < rows; j++) {
    for (let i = 0; i < cols; i++) {
      let sum = 0;
      for (let dj = 0; dj < 3; dj++) for (let di = 0; di < 3; di++) sum += raw[(j + dj) * (cols + 2) + i + di];
      depth[j * cols + i] = sum / 9;
    }
  }
  /** Bilinear depth at grid coordinate (u, v) (in tiles, 0 = center of tile tx0). */
  const depthAt = (u: number, v: number) => {
    const i = Math.floor(u);
    const j = Math.floor(v);
    const fx = u - i;
    const fy = v - j;
    const k = j * cols + i;
    const top = depth[k] + (depth[k + 1] - depth[k]) * fx;
    const bottom = depth[k + cols] + (depth[k + cols + 1] - depth[k + cols]) * fx;
    return top + (bottom - top) * fy;
  };
  /** Brightness factor and height (in tiles) at world (x, y). */
  const reliefAt = (x: number, y: number) => {
    const u = x / TILE_SIZE - 0.5 - tx0;
    const v = y / TILE_SIZE - 0.5 - ty0;
    // Slope in tiles of height per tile, measured over half a tile on each side, so it
    // changes smoothly instead of jumping at tile borders.
    let gx = depthAt(u + 0.5, v) - depthAt(u - 0.5, v);
    let gy = depthAt(u, v + 0.5) - depthAt(u, v - 0.5);
    // Bumps, fading out towards the edge.
    const d = depthAt(u, v);
    const fade = Math.min(1, d / style.reliefTiles);
    let h = d;
    for (const b of style.bumps) {
      const cos = Math.cos(b.angle ?? 0);
      const sin = Math.sin(b.angle ?? 0);
      const bump = valueNoise(x * cos - y * sin, x * sin + y * cos, b.cell, b.seed);
      const w = fade * b.height;
      h += bump.v * w;
      gx += (bump.dx * cos + bump.dy * sin) * w * TILE_SIZE;
      gy += (bump.dy * cos - bump.dx * sin) * w * TILE_SIZE;
    }
    // Lit when the mass rises towards the lower right (the slope faces the light).
    const light = Math.max(-1, Math.min(1, (gx + gy) / Math.SQRT2));
    return { f: 1 + style.light * light, h, slope: Math.hypot(gx, gy) };
  };

  // The light changes slowly, so it is computed once per block of RELIEF_BLOCK x RELIEF_BLOCK
  // pixels (aligned to the world, so chunks match), for the tiles of the terrain only.
  for (let ty = Math.floor(originY / TILE_SIZE); ty * TILE_SIZE < originY + height; ty++) {
    for (let tx = Math.floor(originX / TILE_SIZE); tx * TILE_SIZE < originX + width; tx++) {
      if (terrainAt(map, tx, ty) !== style.terrain) continue;
      for (let by = ty * TILE_SIZE; by < (ty + 1) * TILE_SIZE; by += RELIEF_BLOCK) {
        for (let bx = tx * TILE_SIZE; bx < (tx + 1) * TILE_SIZE; bx += RELIEF_BLOCK) {
          const { f, h, slope } = reliefAt(bx + RELIEF_BLOCK / 2, by + RELIEF_BLOCK / 2);
          for (let y = by; y < by + RELIEF_BLOCK; y++) {
            const ly = y - originY;
            if (ly < 0 || ly >= height) continue;
            for (let x = bx; x < bx + RELIEF_BLOCK; x++) {
              const lx = x - originX;
              if (lx < 0 || lx >= width) continue;
              const k = (ly * width + lx) * 4;
              style.tint?.(pixels, k, x, y, h, slope);
              pixels[k] *= f;
              pixels[k + 1] *= f;
              pixels[k + 2] *= f;
            }
          }
        }
      }
    }
  }
}

/**
 * The rock casts a shadow this far to the lower right onto the terrain next to it.
 * Less than a tile: drawRockDetails relies on it.
 */
export const ROCK_SHADOW_OFFSET = 6;
const ROCK_SHADOW_SHADE = 0.65;

/** Cracks: at most one per cell of this size (world units), with this chance. */
const CRACK_CELL = 3 * TILE_SIZE;
const CRACK_CHANCE = 0.6;
const CRACK_MAX_LENGTH = 28;

/** Boulders inside the rock: at most one per cell of this size, with this chance. */
const BOULDER_CELL = 2 * TILE_SIZE;
const BOULDER_CHANCE = 0.25;
/** Edge boulders sit this far from the center of their tile, towards the open side. */
const EDGE_BOULDER_SHIFT = 4;
export const BOULDER_MAX_RADIUS = 9;

export const BOULDER_STYLE: BlobStyle = {
  bumpiness: 0.15,
  shadowOffset: 2,
  shadowShade: 0.65,
  light: 0.35,
  rimShade: 0.8,
  noise: blockNoise(1, 0.05, 35),
};

const isRock = (map: GameMap, x: number, y: number) => visualTerrainAt(map, x, y) === "rock";

/** A boulder at (x, y) with its size and shape taken from the random numbers `r`. */
function boulder(x: number, y: number, minRadius: number, maxRadius: number, rockColor: Rgb, r: (n: number) => number): Blob {
  const shade = 0.9 + r(4) * 0.2;
  return {
    x,
    y,
    radius: minRadius + Math.floor(r(3) * (maxRadius - minRadius + 1)),
    color: [rockColor[0] * shade, rockColor[1] * shade, rockColor[2] * shade],
    bumpPhase: bumpPhase(r(5)),
    bumps: 3 + Math.floor(r(6) * 3),
  };
}

/** The boulder of a cell inside the rock (not on an edge tile), if it has one. */
export function innerBoulderAt(map: GameMap, cellX: number, cellY: number, rockColor: Rgb): Blob | null {
  const r = (n: number) => hash2(cellX, cellY, 400 + n);
  if (r(0) >= BOULDER_CHANCE) return null;
  const x = cellX * BOULDER_CELL + 3 + Math.floor(r(1) * (BOULDER_CELL - 6));
  const y = cellY * BOULDER_CELL + 3 + Math.floor(r(2) * (BOULDER_CELL - 6));
  // Not on an edge tile: all 8 neighbours of its tile are rock too.
  const tx = Math.floor(x / TILE_SIZE);
  const ty = Math.floor(y / TILE_SIZE);
  for (let dy = -1; dy <= 1; dy++) {
    for (let dx = -1; dx <= 1; dx++) if (terrainAt(map, tx + dx, ty + dy) !== "rock") return null;
  }
  return boulder(x, y, 3, 6, rockColor, r);
}

/**
 * The boulder of a rock tile at the edge of the rock (a tile with walkable terrain among its
 * 8 neighbours), if it is one. It stands on that tile, shifted towards the open side, so it
 * sticks out over the terrain next to the rock and hides the square edge of the tiles.
 */
export function edgeBoulderAt(map: GameMap, tileX: number, tileY: number, rockColor: Rgb, terrain: Terrain = "rock"): Blob | null {
  if (terrainAt(map, tileX, tileY) !== terrain) return null;
  let openX = 0;
  let openY = 0;
  let open = false;
  for (let dy = -1; dy <= 1; dy++) {
    for (let dx = -1; dx <= 1; dx++) {
      if ((dx || dy) && isOpen(map, tileX + dx, tileY + dy, terrain)) {
        open = true;
        openX += dx;
        openY += dy;
      }
    }
  }
  if (!open) return null;
  const r = (n: number) => hash2(tileX, tileY, 500 + n);
  const length = Math.hypot(openX, openY);
  const shift = length > 0 ? EDGE_BOULDER_SHIFT / length : 0;
  // Stay on the tile (1 pixel from its border).
  const local = (open: number, random: number) =>
    Math.max(1, Math.min(TILE_SIZE - 2, TILE_SIZE / 2 + Math.round(open * shift) + Math.floor(random * 3) - 1));
  const x = tileX * TILE_SIZE + local(openX, r(1));
  const y = tileY * TILE_SIZE + local(openY, r(2));
  return boulder(x, y, 5, BOULDER_MAX_RADIUS, rockColor, r);
}

/** The pixels (world positions) of the crack of a cell, if it has one; it only runs over rock. */
export function crackAt(map: GameMap, cellX: number, cellY: number): { x: number; y: number }[] {
  const r = (n: number) => hash2(cellX, cellY, 600 + n);
  if (r(0) >= CRACK_CHANCE) return [];
  let px = cellX * CRACK_CELL + r(1) * CRACK_CELL;
  let py = cellY * CRACK_CELL + r(2) * CRACK_CELL;
  let angle = r(3) * Math.PI * 2;
  const length = 12 + Math.floor(r(4) * (CRACK_MAX_LENGTH - 12));
  const points: { x: number; y: number }[] = [];
  for (let i = 0; i < length; i++) {
    const x = Math.floor(px);
    const y = Math.floor(py);
    if (!isRock(map, x, y)) break;
    const last = points[points.length - 1];
    if (!last || last.x !== x || last.y !== y) points.push({ x, y });
    angle += (hash2(cellX * 64 + i, cellY, 610) - 0.5) * 0.9;
    px += Math.cos(angle);
    py += Math.sin(angle);
  }
  return points;
}

/** How far details of a rock tile can reach outside it (edge boulder plus its shadow). */
export const DETAIL_REACH =
  TILE_SIZE / 2 + EDGE_BOULDER_SHIFT + 2 + blobReach(BOULDER_MAX_RADIUS, BOULDER_STYLE.bumpiness) + BOULDER_STYLE.shadowOffset;

/**
 * Darkens the terrain to the lower right of `terrain` in a chunk whose top-left corner is at
 * world (originX, originY): the shadow of the raised mass (in its drawn shape, see
 * terrainShape), `offset` (less than a tile) to the lower right, by the factor `shadeFactor`.
 */
export function drawShadow(
  map: GameMap,
  chunk: ChunkPixels,
  originX: number,
  originY: number,
  terrain: Terrain,
  offset: number,
  shadeFactor: number,
): void {
  const { width, height, pixels } = chunk;
  // The offset is less than a tile and a cut corner reaches half a tile into a neighbour, so
  // only tiles with the terrain at most two tiles to their left or top can get shadow.
  for (let ty = Math.floor(originY / TILE_SIZE); ty * TILE_SIZE < originY + height; ty++) {
    for (let tx = Math.floor(originX / TILE_SIZE); tx * TILE_SIZE < originX + width; tx++) {
      // Inside the mass (no other terrain beside the tile) nothing is in shadow either.
      if (
        terrainAt(map, tx, ty) === terrain &&
        terrainAt(map, tx - 1, ty) === terrain &&
        terrainAt(map, tx + 1, ty) === terrain &&
        terrainAt(map, tx, ty - 1) === terrain &&
        terrainAt(map, tx, ty + 1) === terrain
      ) {
        continue;
      }
      let near = false;
      for (let dy = -2; dy <= 1 && !near; dy++) {
        for (let dx = -2; dx <= 1 && !near; dx++) near = terrainAt(map, tx + dx, ty + dy) === terrain;
      }
      if (!near) continue;
      for (let y = Math.max(ty * TILE_SIZE, originY); y < Math.min((ty + 1) * TILE_SIZE, originY + height); y++) {
        for (let x = Math.max(tx * TILE_SIZE, originX); x < Math.min((tx + 1) * TILE_SIZE, originX + width); x++) {
          if (visualTerrainAt(map, x, y) === terrain || visualTerrainAt(map, x - offset, y - offset) !== terrain) continue;
          const k = ((y - originY) * width + x - originX) * 4;
          pixels[k] *= shadeFactor;
          pixels[k + 1] *= shadeFactor;
          pixels[k + 2] *= shadeFactor;
        }
      }
    }
  }
}

/**
 * Draws the details of the rock into a chunk whose top-left corner is at world
 * (originX, originY), after drawRockRelief: the shadow of the rock on the terrain to its lower
 * right, cracks, and boulders (inside the rock and sticking out over its edge).
 */
export function drawRockDetails(map: GameMap, chunk: ChunkPixels, originX: number, originY: number, rockColor: string): void {
  const { width, height, pixels } = chunk;
  const color = hexToRgb(rockColor);
  const tx0 = Math.floor((originX - DETAIL_REACH) / TILE_SIZE);
  const tx1 = Math.floor((originX + width + DETAIL_REACH) / TILE_SIZE);
  const ty0 = Math.floor((originY - DETAIL_REACH) / TILE_SIZE);
  const ty1 = Math.floor((originY + height + DETAIL_REACH) / TILE_SIZE);
  let anyRock = false;
  for (let ty = ty0; ty <= ty1 && !anyRock; ty++) {
    for (let tx = tx0; tx <= tx1 && !anyRock; tx++) anyRock = terrainAt(map, tx, ty) === "rock";
  }
  if (!anyRock) return;

  const shade = (lx: number, ly: number, f: number) => {
    const k = (ly * width + lx) * 4;
    pixels[k] *= f;
    pixels[k + 1] *= f;
    pixels[k + 2] *= f;
  };

  drawShadow(map, chunk, originX, originY, "rock", ROCK_SHADOW_OFFSET, ROCK_SHADOW_SHADE);

  // Cracks: a dark line with a lit lip on its lower right side.
  const shadeRock = (x: number, y: number, f: number) => {
    const lx = x - originX;
    const ly = y - originY;
    if (lx >= 0 && ly >= 0 && lx < width && ly < height && isRock(map, x, y)) shade(lx, ly, f);
  };
  const cx0 = Math.floor((originX - CRACK_MAX_LENGTH) / CRACK_CELL);
  const cx1 = Math.floor((originX + width + CRACK_MAX_LENGTH) / CRACK_CELL);
  const cy0 = Math.floor((originY - CRACK_MAX_LENGTH) / CRACK_CELL);
  const cy1 = Math.floor((originY + height + CRACK_MAX_LENGTH) / CRACK_CELL);
  for (let cy = cy0; cy <= cy1; cy++) {
    for (let cx = cx0; cx <= cx1; cx++) {
      const crack = crackAt(map, cx, cy);
      const onCrack = new Set(crack.map((p) => p.y * 65536 + p.x));
      for (const p of crack) {
        if (!onCrack.has((p.y + 1) * 65536 + p.x + 1)) shadeRock(p.x + 1, p.y + 1, 1.15);
      }
      for (const p of crack) shadeRock(p.x, p.y, 0.6);
    }
  }

  // Boulders, top to bottom.
  const boulders: Blob[] = [];
  const bx0 = Math.floor((originX - DETAIL_REACH) / BOULDER_CELL);
  const bx1 = Math.floor((originX + width + DETAIL_REACH) / BOULDER_CELL);
  const by0 = Math.floor((originY - DETAIL_REACH) / BOULDER_CELL);
  const by1 = Math.floor((originY + height + DETAIL_REACH) / BOULDER_CELL);
  for (let by = by0; by <= by1; by++) {
    for (let bx = bx0; bx <= bx1; bx++) {
      const b = innerBoulderAt(map, bx, by, color);
      if (b) boulders.push(b);
    }
  }
  for (let ty = ty0; ty <= ty1; ty++) {
    for (let tx = tx0; tx <= tx1; tx++) {
      const b = edgeBoulderAt(map, tx, ty, color);
      if (b) boulders.push(b);
    }
  }
  boulders.sort((a, b) => a.y - b.y || a.x - b.x);
  for (const b of boulders) drawBlob(chunk, originX, originY, b, BOULDER_STYLE);
}
