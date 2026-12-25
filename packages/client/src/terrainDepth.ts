import { terrainAt, type GameMap, type Terrain } from "@prymoris/shared";

/**
 * How deep tiles lie inside an area of one terrain: the distance (in tiles) from the center
 * of a tile to the edge of the area, roughly the distance to the center of the nearest tile of
 * other terrain minus half a tile, at most `maxTiles`. 0 for tiles of other terrain. Outside the
 * map counts as the same terrain (an area does not end at the map border).
 *
 * Computed for a block of cols x rows tiles starting at tile (tx0, ty0), row by row, with a
 * chamfer distance transform (steps of 1 and sqrt 2 between tile centers) over the block plus
 * a margin. That is much faster than searching around every tile.
 */
export function terrainDepthGrid(
  map: GameMap,
  terrain: Terrain,
  maxTiles: number,
  tx0: number,
  ty0: number,
  cols: number,
  rows: number,
): Float32Array {
  const m = Math.ceil(maxTiles) + 1;
  const w = cols + 2 * m;
  const h = rows + 2 * m;
  const dist = new Float32Array(w * h);
  for (let j = 0; j < h; j++) {
    for (let i = 0; i < w; i++) {
      const t = terrainAt(map, tx0 - m + i, ty0 - m + j);
      dist[j * w + i] = t !== null && t !== terrain ? 0 : Infinity;
    }
  }
  chamferDistance(dist, w, h);
  const depth = new Float32Array(cols * rows);
  for (let j = 0; j < rows; j++) {
    for (let i = 0; i < cols; i++) {
      if (terrainAt(map, tx0 + i, ty0 + j) !== terrain) continue;
      depth[j * cols + i] = Math.min(maxTiles, dist[(j + m) * w + i + m] - 0.5);
    }
  }
  return depth;
}

/**
 * Turns a grid of 0 (source) and Infinity into the distance to the nearest source, with steps
 * of 1 and sqrt 2 between neighbouring cells (a chamfer distance transform).
 */
export function chamferDistance(dist: Float32Array, w: number, h: number): void {
  const D = Math.SQRT2;
  for (let j = 0; j < h; j++) {
    for (let i = 0; i < w; i++) {
      const k = j * w + i;
      let d = dist[k];
      if (d === 0) continue;
      if (i > 0) d = Math.min(d, dist[k - 1] + 1);
      if (j > 0) {
        d = Math.min(d, dist[k - w] + 1);
        if (i > 0) d = Math.min(d, dist[k - w - 1] + D);
        if (i < w - 1) d = Math.min(d, dist[k - w + 1] + D);
      }
      dist[k] = d;
    }
  }
  for (let j = h - 1; j >= 0; j--) {
    for (let i = w - 1; i >= 0; i--) {
      const k = j * w + i;
      let d = dist[k];
      if (d === 0) continue;
      if (i < w - 1) d = Math.min(d, dist[k + 1] + 1);
      if (j < h - 1) {
        d = Math.min(d, dist[k + w] + 1);
        if (i < w - 1) d = Math.min(d, dist[k + w + 1] + D);
        if (i > 0) d = Math.min(d, dist[k + w - 1] + D);
      }
      dist[k] = d;
    }
  }
}
