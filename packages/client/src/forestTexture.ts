import { TILE_SIZE, terrainAt, type GameMap } from "@wowrs/shared";
import { hash2 } from "./grassTexture";
import { hexToRgb, setPixel, type ChunkPixels, type Rgb, type TilePainter } from "./terrainChunks";

/**
 * Procedural forest: a dark, slightly noisy forest floor with round tree crowns (seen from
 * above) on top. Everything is derived from the position, so it always looks the same.
 * The trees stand on forest tiles, but their crowns hang over the terrain around the forest,
 * so its edge looks natural instead of following the tiles.
 */

/** Maximum brightness variation per pixel of the forest floor (0.08 = +-8%). */
export const FOREST_FLOOR_NOISE = 0.08;

/** Paints a forest tile: the floor color with fine and coarse noise. */
export function forestFloorPainter(floorColor: string): TilePainter {
  const [r, g, b] = hexToRgb(floorColor);
  return (_map, tileX, tileY, chunk, px0, py0) => {
    for (let ly = 0; ly < TILE_SIZE; ly++) {
      const y = tileY * TILE_SIZE + ly;
      for (let lx = 0; lx < TILE_SIZE; lx++) {
        const x = tileX * TILE_SIZE + lx;
        const fine = (hash2(x, y, 21) - 0.5) * FOREST_FLOOR_NOISE;
        const coarse = (hash2(x >> 3, y >> 3, 22) - 0.5) * 2 * FOREST_FLOOR_NOISE;
        const f = 1 + fine + coarse;
        setPixel(chunk, px0 + lx, py0 + ly, r * f, g * f, b * f);
      }
    }
  };
}

/** Trees are placed on a grid of square cells of this size (world units); one candidate per cell. */
export const TREE_CELL = 2 * TILE_SIZE;
/** Crown radius range (world units). */
export const TREE_MIN_RADIUS = 11;
export const TREE_MAX_RADIUS = 17;
/** The crown edge is bumpy: the radius varies by up to this fraction around the crown. */
const TREE_BUMPINESS = 0.08;
/** The bumps start at one of this many angles, so crown shapes repeat and can be cached. */
const BUMP_PHASES = 8;
/** How far a crown reaches from its center at most, bumps included (world units). */
export const TREE_MAX_CROWN_REACH = TREE_MAX_RADIUS * (1 + TREE_BUMPINESS);
/** The shadow is the crown shifted this far to the lower right, darkening what is below. */
export const TREE_SHADOW_OFFSET = 4;
const TREE_SHADOW_SHADE = 0.6;

/** Crown colors; every tree gets one of them. */
export const TREE_COLORS = ["#2f6b33", "#3a7a35", "#285c2f"] as const;

export interface Tree {
  /** World position of the center of the crown. */
  x: number;
  y: number;
  radius: number;
  color: Rgb;
  /** Phase and number of bumps of the crown edge. */
  bumpPhase: number;
  bumps: number;
}

const isForest = (map: GameMap, x: number, y: number) =>
  terrainAt(map, Math.floor(x / TILE_SIZE), Math.floor(y / TILE_SIZE)) === "forest";

/**
 * The tree of a cell: every cell with at least one forest tile has one, with its center on a
 * forest tile. Normally the center is a random spot in the cell; if that spot is not forest
 * (at the edge of the forest), it is a random spot in one of the cell's forest tiles instead.
 * The crown can hang over the terrain next to the forest.
 */
export function treeAt(map: GameMap, cellX: number, cellY: number): Tree | null {
  const r = (n: number) => hash2(cellX, cellY, 200 + n);
  let x = cellX * TREE_CELL + 3 + Math.floor(r(1) * (TREE_CELL - 6));
  let y = cellY * TREE_CELL + 3 + Math.floor(r(2) * (TREE_CELL - 6));
  if (!isForest(map, x, y)) {
    const tilesPerCell = TREE_CELL / TILE_SIZE;
    const forestTiles: { tx: number; ty: number }[] = [];
    for (let ty = cellY * tilesPerCell; ty < (cellY + 1) * tilesPerCell; ty++) {
      for (let tx = cellX * tilesPerCell; tx < (cellX + 1) * tilesPerCell; tx++) {
        if (terrainAt(map, tx, ty) === "forest") forestTiles.push({ tx, ty });
      }
    }
    if (forestTiles.length === 0) return null;
    const { tx, ty } = forestTiles[Math.floor(r(7) * forestTiles.length)];
    x = tx * TILE_SIZE + 1 + Math.floor(r(8) * (TILE_SIZE - 2));
    y = ty * TILE_SIZE + 1 + Math.floor(r(9) * (TILE_SIZE - 2));
  }
  return crown(x, y, r);
}

/** A tree at (x, y) with its size, color and shape taken from the random numbers `r`. */
function crown(x: number, y: number, r: (n: number) => number): Tree {
  return {
    x,
    y,
    radius: TREE_MIN_RADIUS + Math.floor(r(3) * (TREE_MAX_RADIUS - TREE_MIN_RADIUS + 1)),
    color: hexToRgb(TREE_COLORS[Math.floor(r(4) * TREE_COLORS.length)]),
    bumpPhase: (Math.floor(r(5) * BUMP_PHASES) / BUMP_PHASES) * Math.PI * 2,
    bumps: 5 + Math.floor(r(6) * 3),
  };
}

/** Edge trees sit this far from the center of their tile, towards the open side (world units). */
const EDGE_TREE_SHIFT = 3;

/**
 * The extra tree of a forest tile at the edge of the forest (a tile with a non-forest tile
 * among its 8 neighbours), if it is one. It stands on that tile, shifted towards the open
 * side, so its crown hides the edge.
 */
export function edgeTreeAt(map: GameMap, tileX: number, tileY: number): Tree | null {
  if (terrainAt(map, tileX, tileY) !== "forest") return null;
  let openX = 0;
  let openY = 0;
  let open = false;
  for (let dy = -1; dy <= 1; dy++) {
    for (let dx = -1; dx <= 1; dx++) {
      if ((dx || dy) && terrainAt(map, tileX + dx, tileY + dy) !== "forest") {
        open = true;
        openX += dx;
        openY += dy;
      }
    }
  }
  if (!open) return null;
  const r = (n: number) => hash2(tileX, tileY, 300 + n);
  const length = Math.hypot(openX, openY);
  const shift = length > 0 ? EDGE_TREE_SHIFT / length : 0;
  const x = tileX * TILE_SIZE + TILE_SIZE / 2 + Math.round(openX * shift) + Math.floor(r(1) * 3) - 1;
  const y = tileY * TILE_SIZE + TILE_SIZE / 2 + Math.round(openY * shift) + Math.floor(r(2) * 3) - 1;
  return crown(x, y, r);
}

/** Crown radius of a tree in the direction of (dx, dy). */
function edgeRadius(tree: Tree, dx: number, dy: number): number {
  return tree.radius * (1 + TREE_BUMPINESS * Math.sin(tree.bumps * Math.atan2(dy, dx) + tree.bumpPhase));
}

const MASK_OUTSIDE = 0;
const MASK_CROWN = 1;
const MASK_RIM = 2;

/**
 * The shape of a crown, as a square of (2 * reach + 1) pixels around its center: every pixel
 * is outside, crown, or the dark rim (the outer 1.5 pixels).
 */
function computeCrownMask(tree: Tree, reach: number): Uint8Array {
  const side = 2 * reach + 1;
  const mask = new Uint8Array(side * side);
  const sure = tree.radius * (1 - TREE_BUMPINESS) - 1.5; // always crown, no need for the edge
  for (let dy = -reach; dy <= reach; dy++) {
    for (let dx = -reach; dx <= reach; dx++) {
      const dist2 = dx * dx + dy * dy;
      let m = MASK_CROWN;
      if (dist2 > sure * sure) {
        const edge = edgeRadius(tree, dx, dy);
        m = dist2 > edge * edge ? MASK_OUTSIDE : Math.sqrt(dist2) > edge - 1.5 ? MASK_RIM : MASK_CROWN;
      }
      mask[(dy + reach) * side + dx + reach] = m;
    }
  }
  return mask;
}

/** Crown masks by radius, number of bumps and bump phase (a few hundred shapes at most). */
const crownMasks = new Map<string, Uint8Array>();

function crownMask(tree: Tree, reach: number): Uint8Array {
  const key = `${tree.radius},${tree.bumps},${tree.bumpPhase}`;
  let mask = crownMasks.get(key);
  if (!mask) {
    mask = computeCrownMask(tree, reach);
    crownMasks.set(key, mask);
  }
  return mask;
}

/** How far a tree (with its shadow) reaches from its center. */
const TREE_REACH = Math.ceil(TREE_MAX_RADIUS * (1 + TREE_BUMPINESS)) + TREE_SHADOW_OFFSET;

/** The trees whose crown or shadow can touch a chunk at world (originX, originY), in drawing order. */
export function treesNear(map: GameMap, originX: number, originY: number, width: number, height: number): Tree[] {
  const cellX0 = Math.floor((originX - TREE_REACH) / TREE_CELL);
  const cellX1 = Math.floor((originX + width + TREE_REACH) / TREE_CELL);
  const cellY0 = Math.floor((originY - TREE_REACH) / TREE_CELL);
  const cellY1 = Math.floor((originY + height + TREE_REACH) / TREE_CELL);
  const trees: Tree[] = [];
  for (let cy = cellY0; cy <= cellY1; cy++) {
    for (let cx = cellX0; cx <= cellX1; cx++) {
      const tree = treeAt(map, cx, cy);
      if (tree) trees.push(tree);
    }
  }
  const tileX0 = Math.floor((originX - TREE_REACH) / TILE_SIZE);
  const tileX1 = Math.floor((originX + width + TREE_REACH) / TILE_SIZE);
  const tileY0 = Math.floor((originY - TREE_REACH) / TILE_SIZE);
  const tileY1 = Math.floor((originY + height + TREE_REACH) / TILE_SIZE);
  for (let ty = tileY0; ty <= tileY1; ty++) {
    for (let tx = tileX0; tx <= tileX1; tx++) {
      const tree = edgeTreeAt(map, tx, ty);
      if (tree) trees.push(tree);
    }
  }
  // Top to bottom, so lower crowns overlap higher ones.
  return trees.sort((a, b) => a.y - b.y || a.x - b.x);
}

/**
 * Draws the trees into the pixels of a chunk whose top-left corner is at world
 * (originX, originY): per tree first its shadow, then its crown. A crown is lit from the
 * upper left, a little darker at its rim, and has a leafy pixel noise.
 */
export function drawTrees(map: GameMap, chunk: ChunkPixels, originX: number, originY: number): void {
  const { width, height, pixels } = chunk;
  for (const tree of treesNear(map, originX, originY, width, height)) {
    const reach = Math.ceil(tree.radius * (1 + TREE_BUMPINESS));
    const mask = crownMask(tree, reach);
    const side = 2 * reach + 1;
    // Shadow.
    for (let dy = -reach; dy <= reach; dy++) {
      const ly = tree.y + TREE_SHADOW_OFFSET + dy - originY;
      if (ly < 0 || ly >= height) continue;
      for (let dx = -reach; dx <= reach; dx++) {
        const lx = tree.x + TREE_SHADOW_OFFSET + dx - originX;
        if (lx < 0 || lx >= width) continue;
        if (mask[(dy + reach) * side + dx + reach] === MASK_OUTSIDE) continue;
        const i = (ly * width + lx) * 4;
        pixels[i] *= TREE_SHADOW_SHADE;
        pixels[i + 1] *= TREE_SHADOW_SHADE;
        pixels[i + 2] *= TREE_SHADOW_SHADE;
      }
    }
    // Crown.
    const [r, g, b] = tree.color;
    for (let dy = -reach; dy <= reach; dy++) {
      const y = tree.y + dy;
      const ly = y - originY;
      if (ly < 0 || ly >= height) continue;
      for (let dx = -reach; dx <= reach; dx++) {
        const x = tree.x + dx;
        const lx = x - originX;
        if (lx < 0 || lx >= width) continue;
        const m = mask[(dy + reach) * side + dx + reach];
        if (m === MASK_OUTSIDE) continue;
        // Light from the upper left: -1 (lower right) .. 1 (upper left).
        const light = -(dx + dy) / (tree.radius * Math.SQRT2);
        let f = 1 + 0.25 * light;
        if (m === MASK_RIM) f *= 0.75;
        f *= 1 + (hash2(x >> 1, y >> 1, 23) - 0.5) * 0.24; // leafy noise in 2 x 2 blocks
        setPixel(chunk, lx, ly, r * f, g * f, b * f);
      }
    }
  }
}
