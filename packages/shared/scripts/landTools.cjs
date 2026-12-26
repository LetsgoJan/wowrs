/*
 * What the scripts that lay out the land of a zone share (eldergroveTerrain.cjs, marshTerrain.cjs): rough patches, distances, and
 * what a ball can reach. A map is an array of colors, one for each tile, row by row.
 */
const hash = (x, y, s) => {
  let h = (x * 374761393 + y * 668265263 + s * 1274126177) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
};
/** Smooth noise of three sizes, between -1 and 1. */
const soft = (x, y, size, s) => {
  let total = 0;
  for (let octave = 0, cell = size, weight = 4 / 7; octave < 3; octave++, cell /= 2, weight /= 2) {
    const [ix, iy] = [Math.floor(x / cell), Math.floor(y / cell)];
    const smooth = (t) => t * t * (3 - 2 * t);
    const [u, v] = [smooth(x / cell - ix), smooth(y / cell - iy)];
    const at = (i, j) => hash(ix + i, iy + j, s + octave * 101) * 2 - 1;
    total += weight * ((at(0, 0) * (1 - u) + at(1, 0) * u) * (1 - v) + (at(0, 1) * (1 - u) + at(1, 1) * u) * v);
  }
  return total;
};
/** Is the tile in this rough patch? The noise bends its shape and makes its edge ragged. */
const inPatch = (x, y, [cx, cy, a, b], s, rough = 0.45, bend = 26) => {
  const u = x + soft(x, y, 58, s) * bend * 1.7 + soft(x, y, 11, s + 5) * 7;
  const v = y + soft(x, y, 58, s + 1) * bend * 1.7 + soft(x, y, 11, s + 6) * 7;
  return Math.hypot((u - cx) / a, (v - cy) / b) + soft(x, y, 20, s + 2) * rough < 1;
};

/** Steps to the nearest tile for which the test holds, up to `most`; 255 further away. */
const stepsOver = (W, H, test, most) => {
  const SIZE = W * H;
  const steps = new Uint8Array(SIZE).fill(255);
  let line = [];
  for (let i = 0; i < SIZE; i++) if (test(i)) (steps[i] = 0), line.push(i);
  for (let n = 1; n <= most && line.length; n++) {
    const next = [];
    for (const i of line) {
      const x = i % W;
      for (const j of [x ? i - 1 : -1, x < W - 1 ? i + 1 : -1, i - W, i + W]) if (j >= 0 && j < SIZE && steps[j] === 255) (steps[j] = n), next.push(j);
    }
    line = next;
  }
  return steps;
};
/** Every tile that a ball from the square of the town can cover. */
const reachOf = (g, blocks, W, H) => {
  const SIZE = W * H;
  const beside = (i) => [i - 1, i + 1, i - W, i + W];
  const around = [-W - 1, -W, -W + 1, -1, 0, 1, W - 1, W, W + 1];
  const fits = (i) => i % W > 0 && i % W < W - 1 && i >= W && i < SIZE - W && around.every((d) => !blocks.has(g[i + d]));
  const covered = new Uint8Array(SIZE);
  const seen = new Uint8Array(SIZE);
  const todo = [640 * W + 1449];
  if (!fits(todo[0])) throw new Error("the square of the town is not where it was");
  seen[todo[0]] = 1;
  while (todo.length) {
    const i = todo.pop();
    for (const d of around) covered[i + d] = 1;
    for (const j of beside(i)) if (!seen[j] && fits(j)) (seen[j] = 1), todo.push(j);
  }
  return covered;
};

/** The land without the special points: each has the most common terrain around it. Also gives the tiles of the points. */
const withoutPoints = (map, terrains, W) => {
  const g = map.slice();
  const points = [];
  for (let i = 0; i < map.length; i++) {
    if (terrains.has(map[i])) continue;
    const around = new Map();
    for (const d of [-W - 1, -W, -W + 1, -1, 1, W - 1, W, W + 1]) if (terrains.has(map[i + d])) around.set(map[i + d], (around.get(map[i + d]) ?? 0) + 1);
    g[i] = [...around].sort((a, b) => b[1] - a[1])[0][0];
    points.push(i);
  }
  return { g, points };
};

module.exports = { soft, inPatch, stepsOver, reachOf, withoutPoints };
