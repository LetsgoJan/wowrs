import { TILE_SIZE } from "./constants";
import { BLOCKING_TERRAINS, terrainAt, type GameMap, type Terrain } from "./map";

/**
 * The shape of the terrain, for the game rules and for drawing alike: tiles are connected
 * diagonally where possible, so the edges between terrains do not follow the square tiles. A
 * corner of a tile is cut off when the two tiles beside that corner (e.g. above and to the right)
 * have the same other terrain and the tile diagonally across the corner does not have the tile's
 * own terrain. The triangle between the middle of those two sides and the corner then has the
 * terrain of the two neighbours. A staircase of tiles thus becomes one straight diagonal line:
 *
 *   x x o o        the x tile in the middle loses its top right corner and the o tile to its
 *   x x x o        right gets the x terrain in its bottom left corner: one line from the middle
 *   x x x x        of the top of the first to the middle of the bottom of the second.
 *
 * Collisions, the floor under a ball and the drawing all use this shape.
 */

/** A corner of a tile: -1 is the left (or top) side, 1 the right (or bottom) side. */
export type Side = -1 | 1;

/** The terrain that covers this corner of tile (tx, ty) when it is cut off, or null when it is not. */
export function cutCorner(map: GameMap, tx: number, ty: number, sx: Side, sy: Side): Terrain | null {
  const own = terrainAt(map, tx, ty);
  if (own === null) return null;
  const side = terrainAt(map, tx + sx, ty);
  if (side === null || side === own || terrainAt(map, tx, ty + sy) !== side || terrainAt(map, tx + sx, ty + sy) === own) return null;
  return side;
}

/**
 * The terrain at a point of the world: that of its tile, unless a cut corner covers it. A point
 * exactly on the diagonal of a cut corner belongs to the tile. Null outside the map.
 */
export function terrainAtPoint(map: GameMap, x: number, y: number): Terrain | null {
  const tx = Math.floor(x / TILE_SIZE);
  const ty = Math.floor(y / TILE_SIZE);
  const own = terrainAt(map, tx, ty);
  if (own === null) return null;
  const lx = x - tx * TILE_SIZE;
  const ly = y - ty * TILE_SIZE;
  const sx: Side = lx < TILE_SIZE / 2 ? -1 : 1;
  const sy: Side = ly < TILE_SIZE / 2 ? -1 : 1;
  // Distance to the corner along both sides.
  const d = (sx < 0 ? lx : TILE_SIZE - lx) + (sy < 0 ? ly : TILE_SIZE - ly);
  if (d >= TILE_SIZE / 2) return own;
  return cutCorner(map, tx, ty, sx, sy) ?? own;
}

/** Which terrain a ball cannot move through. Outside the map (null) never blocks: the world edge stops balls. */
export type TerrainBlocker = (terrain: Terrain) => boolean;

/** A convex polygon, its corners in order. */
export type Polygon = readonly (readonly [number, number])[];

/**
 * The parts of tile (tx, ty) that `blocks` a ball, as convex polygons: the tile without its cut
 * corners when its own terrain blocks (a cut corner of blocking terrain stays part of it), and a
 * cut corner of blocking terrain in a tile that does not block.
 */
export function blockingShapes(map: GameMap, tx: number, ty: number, blocks: TerrainBlocker): Polygon[] {
  const own = terrainAt(map, tx, ty);
  if (own === null) return [];
  const T = TILE_SIZE;
  const x0 = tx * T;
  const y0 = ty * T;
  const ownBlocks = blocks(own);
  // Most tiles have the terrain of all four neighbours along their sides: no corner is cut.
  const sides = [terrainAt(map, tx - 1, ty), terrainAt(map, tx + 1, ty), terrainAt(map, tx, ty - 1), terrainAt(map, tx, ty + 1)];
  if (sides.every((t) => t === own || t === null)) {
    return ownBlocks ? [[[x0, y0], [x0 + T, y0], [x0 + T, y0 + T], [x0, y0 + T]]] : [];
  }
  // Corners clockwise from the top left, each with its two neighbours along the sides.
  const corners: { sx: Side; sy: Side; at: [number, number]; before: [number, number]; after: [number, number] }[] = [
    { sx: -1, sy: -1, at: [x0, y0], before: [x0, y0 + T / 2], after: [x0 + T / 2, y0] },
    { sx: 1, sy: -1, at: [x0 + T, y0], before: [x0 + T / 2, y0], after: [x0 + T, y0 + T / 2] },
    { sx: 1, sy: 1, at: [x0 + T, y0 + T], before: [x0 + T, y0 + T / 2], after: [x0 + T / 2, y0 + T] },
    { sx: -1, sy: 1, at: [x0, y0 + T], before: [x0 + T / 2, y0 + T], after: [x0, y0 + T / 2] },
  ];
  const shapes: Polygon[] = [];
  const tile: [number, number][] = [];
  for (const c of corners) {
    const cut = cutCorner(map, tx, ty, c.sx, c.sy);
    const cutBlocks = cut !== null && blocks(cut);
    if (ownBlocks) {
      if (cut !== null && !cutBlocks) tile.push(c.before, c.after);
      else tile.push(c.at);
    } else if (cutBlocks) {
      shapes.push([c.before, c.at, c.after]);
    }
  }
  if (ownBlocks) shapes.push(tile);
  return shapes;
}

/** The point of a convex polygon closest to (x, y), and whether (x, y) lies inside it. */
export function closestOnPolygon(polygon: Polygon, x: number, y: number): { x: number; y: number; inside: boolean } {
  let best = { x, y, dist: Infinity };
  let inside = true;
  for (let i = 0; i < polygon.length; i++) {
    const [ax, ay] = polygon[i];
    const [bx, by] = polygon[(i + 1) % polygon.length];
    const ex = bx - ax;
    const ey = by - ay;
    // Clockwise on screen (y down): the inside is to the right of every edge.
    if (ex * (y - ay) - ey * (x - ax) < 0) inside = false;
    const t = Math.max(0, Math.min(1, ((x - ax) * ex + (y - ay) * ey) / (ex * ex + ey * ey)));
    const px = ax + t * ex;
    const py = ay + t * ey;
    const dist = Math.hypot(x - px, y - py);
    if (dist < best.dist) best = { x: px, y: py, dist };
  }
  return { x: best.x, y: best.y, inside };
}

/** Is there terrain that blocks players at this point (in the shape it is drawn)? */
export function isBlockedAt(map: GameMap, x: number, y: number): boolean {
  const terrain = terrainAtPoint(map, x, y);
  return terrain !== null && BLOCKING_TERRAINS.has(terrain);
}
