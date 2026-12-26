/*
 * Gives the Driftmoor Coast its own terrains (see Driftmoor Coast in docs/DESIGN.md): dunes behind the beach, shingle
 * around the headlands, chalk cliffs above the beach, and heath with bog on the moor. It is the last step of drawTown.cjs, when the creatures have their
 * places: a special point keeps its pixel, and takes the terrain around it. A cliff blocks, so it stays away from them, and
 * it never closes off a place that a ball could reach.
 */
const DUNE = 0xd9b85c;
const SHINGLE = 0xa39c92;
const CHALK = 0xf4f0e4;
const HEATH = 0x96628f;
const BOG = 0x3a2d22;

/** The part of the map where the coast is (tiles). */
const [LEFT, TOP, RIGHT, BOTTOM] = [1740, 385, 1960, 1130];
/** Shingle: [middle x, y, half width, half height] of rough patches. */
const SHINGLE_AT = [[1925, 455, 46, 50], [1897, 588, 22, 22], [1906, 1060, 28, 44], [1902, 846, 12, 11]];
/** Between which rows the land drops to the beach in a cliff, with ways down between them; and from which column on. */
const CLIFFS = [[496, 541, 1840], [554, 592, 1840], [1028, 1049, 1862], [1060, 1088, 1862]];
/** The fishing village and its beach stay as they are: the sea attacks there in the quest Forty Paces. [middle x, y, half width, half height] */
const VILLAGE = [1838, 972, 58, 52];
/** Heath: [middle x, y, half width, half height, how far into the green around it] of the moor and a strip below the mountains. The dark grass there becomes heath. */
const HEATH_AT = [[1722, 1000, 78, 72, 0.8], [1680, 470, 34, 82, 0.75]];
/** Bog lies on the heath: around the ponds of the moor, and in these places. */
const BOG_AT = [[1716, 948, 17, 10], [1768, 1018, 12, 17], [1690, 1040, 12, 9]];
/** No cliff within this many tiles of a special point. */
const POINT_ROOM = 6;

const hash = (x, y, s) => {
  let h = (x * 374761393 + y * 668265263 + s * 1274126177) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
};
/** Smooth noise of three sizes, about -1 to 1. */
const noise = (x, y, size, s) => {
  let total = 0;
  for (let octave = 0, cell = size, weight = 4 / 7; octave < 3; octave++, cell /= 2, weight /= 2) {
    const [ix, iy] = [Math.floor(x / cell), Math.floor(y / cell)];
    const smooth = (t) => t * t * (3 - 2 * t);
    const [u, v] = [smooth(x / cell - ix), smooth(y / cell - iy)];
    const at = (i, j) => hash(ix + i, iy + j, s + octave * 101) * 2 - 1;
    total += weight * ((at(0, 0) * (1 - u) + at(1, 0) * u) * (1 - v) + (at(0, 1) * (1 - u) + at(1, 1) * u) * v);
  }
  return total * 1.6;
};

function addCoast({ g, W, H, C }) {
  const green = new Set([C.grass, C.light, C.dark]);
  const terrains = new Set([...Object.values(C), DUNE, SHINGLE, CHALK, HEATH, BOG]);
  /** Steps to the nearest tile with this color, up to 40. */
  const stepsTo = (test) => {
    const steps = new Float32Array(W * H).fill(99);
    let line = [];
    for (let y = TOP - 40; y < BOTTOM + 40; y++) for (let x = 1580; x < W; x++) if (test(g[y * W + x])) (steps[y * W + x] = 0), line.push(y * W + x);
    for (let n = 1; n <= 40; n++) {
      const next = [];
      for (const i of line) {
        const x = i % W;
        for (const j of [x > 0 ? i - 1 : -1, x < W - 1 ? i + 1 : -1, i - W, i + W]) if (j >= 0 && j < W * H && steps[j] === 99) (steps[j] = n), next.push(j);
      }
      line = next;
    }
    return steps;
  };
  const toSand = stepsTo((c) => c === C.sand);
  const toRoad = stepsTo((c) => c === C.ground);
  const toPoint = stepsTo((c) => !terrains.has(c));
  const toPond = stepsTo((c) => c === C.water);
  const toGreen = stepsTo((c) => green.has(c));

  const WALK = new Set([...green, C.ground, C.stone, C.sand, C.shallow, C.pier, C.snow, C.snowGr, C.hot, C.superHot, C.ice, C.gate, DUNE, SHINGLE, HEATH, BOG]);
  const walkable = (i) => WALK.has(g[i]) || !terrains.has(g[i]);
  /** Where a ball can get to in and around the coast, from the coast road: every tile it covers. */
  const reach = () => {
    const fits = (i) => [-W - 1, -W, -W + 1, -1, 0, 1, W - 1, W, W + 1].every((d) => walkable(i + d));
    const covered = new Uint8Array(W * H);
    const seen = new Uint8Array(W * H);
    const todo = [600 * W + 1760];
    if (!fits(todo[0])) throw new Error("the coast road is not where it was");
    seen[todo[0]] = 1;
    while (todo.length) {
      const i = todo.pop();
      for (const d of [-W - 1, -W, -W + 1, -1, 0, 1, W - 1, W, W + 1]) covered[i + d] = 1;
      for (const j of [i - 1, i + 1, i - W, i + W]) {
        const [x, y] = [j % W, (j / W) | 0];
        if (x < 1600 || x > W - 3 || y < 300 || y > H - 3 || seen[j] || !fits(j)) continue;
        seen[j] = 1;
        todo.push(j);
      }
    }
    return covered;
  };
  const before = reach();

  const changes = [];
  for (let y = TOP; y < BOTTOM; y++) {
    for (let x = LEFT; x < RIGHT; x++) {
      const i = y * W + x;
      const c = g[i];
      const [u, v, a, b] = VILLAGE;
      if (Math.hypot((x - u) / a, (y - v) / b) + noise(x, y, 24, 20) * 0.1 < 1) continue;
      if (green.has(c)) {
        // The edges of the coast: no cliff ends on a straight line, and no dune at the edge of the area.
        const bend = noise(x, y, 14, 21) * 5;
        const cliff = CLIFFS.some(([from, to, left]) => y > from + bend && y < to - bend && x > left + bend);
        if (cliff) {
          // The land above a cliff stays green: the dunes are where there is none.
          if (toSand[i] < 6.5 + noise(x, y, 18, 22) * 2.2 && toPoint[i] > POINT_ROOM && toRoad[i] > 3) changes.push([i, CHALK]);
        } else if (toSand[i] < 10 + noise(x, y, 40, 23) * 13 + noise(x, y, 11, 24) * 3 && toRoad[i] > 4 + noise(x, y, 16, 25) * 3 && x > LEFT + 12 + noise(x, y, 26, 26) * 10) changes.push([i, DUNE]);
      } else if (c === C.sand) {
        const shingle = SHINGLE_AT.some(([u, v, a, b], k) => Math.hypot((x + noise(x, y, 40, 27) * 14 - u) / a, (y + noise(x, y, 40, 28) * 14 - v) / b) + noise(x, y, 17, 29 + k) * 0.35 < 1);
        if (shingle) changes.push([i, SHINGLE]);
        // Loose dunes on the beach, and spurs of the dunes behind it.
        else if (toGreen[i] < 5 + noise(x, y, 22, 35) * 9 && noise(x, y, 19, 36) > 0.1) changes.push([i, DUNE]);
      }
    }
  }
  for (const [i, c] of changes) g[i] = c;

  // The moor. The roads keep an edge of grass, and bog stays further away from them: who follows a road is not slowed.
  for (let y = TOP; y < 1075; y++) {
    for (let x = 1630; x < 1800; x++) {
      const i = y * W + x;
      if (!green.has(g[i]) || toRoad[i] <= 3 + (noise(x, y, 20, 40) + 1) * 3) continue;
      const [u, v] = [x + noise(x, y, 46, 41) * 24, y + noise(x, y, 46, 42) * 24];
      const place = HEATH_AT.find(([cx, cy, a, b, far]) => Math.hypot((u - cx) / a, (v - cy) / b) + noise(x, y, 22, 43) * 0.3 < (g[i] === C.dark ? 1 : far));
      if (!place || noise(x, y, 26, 44) > 0.62) continue; // some patches of grass stay open
      const wet = toPond[i] < 8 + noise(x, y, 17, 45) * 7 || BOG_AT.some(([cx, cy, a, b]) => Math.hypot((x + noise(x, y, 18, 46) * 9 - cx) / a, (y + noise(x, y, 18, 47) * 9 - cy) / b) < 1);
      g[i] = wet && place === HEATH_AT[0] && toRoad[i] > 8 ? BOG : HEATH;
    }
  }

  // What a cliff closes off becomes cliff too when it is small, and is a mistake when it is not.
  const after = reach();
  let closed = 0;
  for (let y = TOP; y < BOTTOM; y++) {
    for (let x = LEFT; x < RIGHT; x++) {
      const i = y * W + x;
      if (!before[i] || after[i] || !walkable(i)) continue;
      if (!terrains.has(g[i])) throw new Error(`a cliff closes off the special point at ${x}, ${y}`);
      if ([DUNE, SHINGLE, C.sand, ...green].includes(g[i])) (g[i] = CHALK), closed++;
    }
  }
  if (closed > 300) throw new Error(`the cliffs close off ${closed} tiles`);
  const count = (color) => g.reduce((n, c) => n + (c === color ? 1 : 0), 0);
  console.log("coast: dunes", count(DUNE), "shingle", count(SHINGLE), "chalk", count(CHALK), "closed off", closed, "heath", count(HEATH), "bog", count(BOG));
}

module.exports = { addCoast };
