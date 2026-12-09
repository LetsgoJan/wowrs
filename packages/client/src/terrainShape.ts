import { TILE_SIZE, terrainAt, type GameMap, type Terrain } from "@wowrs/shared";
import type { ChunkPixels } from "./terrainChunks";

/**
 * The drawn shape of the terrain: tiles are connected diagonally where possible, so the edges
 * between terrains do not follow the square tiles. A corner of a tile is cut off when the two
 * tiles beside that corner (e.g. above and to the right) have the same other terrain and the
 * tile diagonally across the corner does not have the tile's own terrain. The triangle between
 * the middle of those two sides and the corner then shows the terrain of the two neighbours.
 * A staircase of tiles thus becomes one straight diagonal line:
 *
 *   x x o o        the x tile in the middle loses its top right corner and the o tile to its
 *   x x x o        right gets the x terrain in its bottom left corner: one line from the middle
 *   x x x x        of the top of the first to the middle of the bottom of the second.
 *
 * This is only how the terrain is drawn: the game rules still use the tiles.
 */

/** Which corner quadrant pixel (x, y) lies in, and the cut terrain there if any. */
function corner(map: GameMap, x: number, y: number) {
  const tx = Math.floor(x / TILE_SIZE);
  const ty = Math.floor(y / TILE_SIZE);
  const own = terrainAt(map, tx, ty);
  const lx = x - tx * TILE_SIZE;
  const ly = y - ty * TILE_SIZE;
  const sx = lx < TILE_SIZE / 2 ? -1 : 1;
  const sy = ly < TILE_SIZE / 2 ? -1 : 1;
  let cut: Terrain | null = null;
  if (own !== null) {
    const side = terrainAt(map, tx + sx, ty);
    if (
      side !== null &&
      side !== own &&
      terrainAt(map, tx, ty + sy) === side &&
      terrainAt(map, tx + sx, ty + sy) !== own
    ) {
      // Distance from the pixel center to the corner, along both sides.
      const dx = sx < 0 ? lx + 0.5 : TILE_SIZE - lx - 0.5;
      const dy = sy < 0 ? ly + 0.5 : TILE_SIZE - ly - 0.5;
      const d = dx + dy;
      // Pixels exactly on the diagonal go to the right-hand corners, so the triangles of two
      // tiles on the same line agree.
      if (d < TILE_SIZE / 2 || (d === TILE_SIZE / 2 && sx > 0)) cut = side;
    }
  }
  return { own, cut, sx, sy, lx, ly, tx, ty };
}

/** The terrain drawn at world pixel (x, y): that of its tile, unless a cut corner covers it. null outside the map. */
export function visualTerrainAt(map: GameMap, x: number, y: number): Terrain | null {
  const c = corner(map, x, y);
  return c.cut ?? c.own;
}

/**
 * Fills the cut corners of the tiles in a chunk whose top-left corner is at world
 * (originX, originY) with the terrain of their neighbours: every pixel in a cut corner takes
 * the pixel one tile further along, inside the neighbour (or, if that one is cut off itself,
 * its mirror image across the tile side). Run it after painting the tiles and before drawing
 * anything that crosses tile edges. Pixels whose source lies outside the chunk are left alone,
 * so render the chunk with a margin of one tile.
 */
export function cutTileCorners(map: GameMap, chunk: ChunkPixels, originX: number, originY: number): void {
  const { width, height, pixels } = chunk;
  const source = pixels.slice();
  const tx0 = Math.floor(originX / TILE_SIZE);
  const ty0 = Math.floor(originY / TILE_SIZE);
  const tx1 = Math.floor((originX + width - 1) / TILE_SIZE);
  const ty1 = Math.floor((originY + height - 1) / TILE_SIZE);
  const copyFrom = (x: number, y: number, k: number, terrain: Terrain): boolean => {
    const lx = x - originX;
    const ly = y - originY;
    if (lx < 0 || ly < 0 || lx >= width || ly >= height || visualTerrainAt(map, x, y) !== terrain) return false;
    const s = (ly * width + lx) * 4;
    pixels[k] = source[s];
    pixels[k + 1] = source[s + 1];
    pixels[k + 2] = source[s + 2];
    return true;
  };
  for (let ty = ty0; ty <= ty1; ty++) {
    for (let tx = tx0; tx <= tx1; tx++) {
      const own = terrainAt(map, tx, ty);
      if (own === null) continue;
      // Only tiles with a different neighbour on a side can have a cut corner.
      if (
        terrainAt(map, tx - 1, ty) === own &&
        terrainAt(map, tx + 1, ty) === own &&
        terrainAt(map, tx, ty - 1) === own &&
        terrainAt(map, tx, ty + 1) === own
      ) {
        continue;
      }
      for (let y = Math.max(ty * TILE_SIZE, originY); y < Math.min((ty + 1) * TILE_SIZE, originY + height); y++) {
        for (let x = Math.max(tx * TILE_SIZE, originX); x < Math.min((tx + 1) * TILE_SIZE, originX + width); x++) {
          const c = corner(map, x, y);
          if (c.cut === null) continue;
          const k = ((y - originY) * width + x - originX) * 4;
          const shiftX = x + c.sx * TILE_SIZE;
          const shiftY = y + c.sy * TILE_SIZE;
          const mirrorX = c.sx < 0 ? 2 * tx * TILE_SIZE - 1 - x : 2 * (tx + 1) * TILE_SIZE - 1 - x;
          const mirrorY = c.sy < 0 ? 2 * ty * TILE_SIZE - 1 - y : 2 * (ty + 1) * TILE_SIZE - 1 - y;
          // Take the pixel from the neighbour whose side is closest first.
          const dx = c.sx < 0 ? c.lx : TILE_SIZE - 1 - c.lx;
          const dy = c.sy < 0 ? c.ly : TILE_SIZE - 1 - c.ly;
          const tries: [number, number][] =
            dx <= dy
              ? [[shiftX, y], [x, shiftY], [mirrorX, y], [x, mirrorY]]
              : [[x, shiftY], [shiftX, y], [x, mirrorY], [mirrorX, y]];
          for (const [sx, sy] of tries) if (copyFrom(sx, sy, k, c.cut)) break;
        }
      }
    }
  }
}
