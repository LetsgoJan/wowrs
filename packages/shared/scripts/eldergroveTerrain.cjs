/*
 * Lays out the land of Eldergrove (see Eldergrove in docs/DESIGN.md). It is the last step of drawTown.cjs, when the creatures
 * have their places: a special point keeps its pixel, and takes the terrain around it. Roads, water, buildings, places, lairs and
 * the grove of the ancient tree stay as they are; the land between them is laid out anew, in big areas:
 * - charred wood on ash along the Fire Lands, pine wood below the mountains and behind the beach, birch wood by the town and the
 *   Great Plain, ancient wood on moss in the middle, and the forest between them: two of those woods never touch;
 * - the trails of before stay open, and there are big open places of fern, moss, ash and grass;
 * - dark grass lies between grass and everything else.
 */
const { zoneAt } = require("../src/zones.ts");

const BIRCH = 0x7d7a3a;
const PINE = 0x1c4a3f;
const ANCIENT = 0x2d3b12;
const CHARRED = 0x1a1614;
const MOSS = 0x6b7430;
const FERN = 0x2f7d52;
const ASH = 0x8e8882;
const DUNE = 0xd9b85c;
const CHALK = 0xf4f0e4;

/** The big woods: [middle x, y, half width, half height] of rough patches (tiles). */
const ANCIENT_AT = [[842, 830, 142, 118], [950, 900, 70, 100], [925, 745, 70, 58]];
const BIRCH_AT = [[1370, 800, 165, 125], [1240, 740, 110, 70], [1500, 720, 70, 56], [372, 735, 95, 58], [450, 900, 60, 50]];
const PINE_AT = [[1000, 700, 130, 42], [1210, 520, 60, 140], [1240, 360, 60, 110], [1400, 1010, 95, 62], [1330, 1110, 60, 60], [620, 1110, 140, 46], [1120, 640, 70, 50]];
const CHARRED_AT = [[735, 725, 92, 52], [585, 690, 80, 42], [535, 560, 58, 80], [500, 480, 64, 70], [400, 625, 72, 40], [800, 650, 40, 46]];
/** The big open places: their floor and the rough patch. "grass" and "dark" are the grass of before. */
const OPEN_AT = [
  [FERN, [690, 995, 92, 38]], [FERN, [560, 985, 46, 42]], [FERN, [1225, 860, 58, 40]], [FERN, [1200, 960, 46, 52]], [FERN, [1330, 905, 40, 30]],
  [MOSS, [915, 885, 30, 22]], [MOSS, [768, 880, 20, 24]], [MOSS, [925, 775, 20, 24]], [MOSS, [955, 990, 40, 20]], [MOSS, [850, 1040, 52, 20]], [MOSS, [1130, 1020, 50, 22]],
  [ASH, [720, 725, 50, 24]], [ASH, [500, 480, 50, 56]], [ASH, [405, 612, 52, 28]], [ASH, [600, 712, 44, 18]],
  ["grass", [1375, 850, 52, 30]], ["grass", [1240, 715, 40, 22]], ["grass", [1310, 810, 40, 26]], ["grass", [1460, 745, 34, 18]], ["grass", [375, 740, 60, 26]], ["grass", [590, 745, 60, 18]],
  ["dark", [1215, 610, 18, 46]], ["dark", [1405, 1010, 40, 20]], ["dark", [640, 1105, 44, 18]], ["dark", [515, 1010, 24, 24]],
];
/** Clumps of trees in the widest open places. */
const CLUMPS = [
  [958, 742, 27, 27], [925, 812, 17, 20], [748, 782, 14, 17], [905, 735, 13, 14], [478, 468, 24, 17], [402, 606, 24, 13], [505, 520, 13, 17], [1222, 905, 17, 14],
  [1190, 985, 15, 13], [640, 1000, 19, 12], [1325, 845, 15, 9],
];
/** Places that keep their tiles: [middle x, y, radius]. */
const PLACES = [
  [560, 900, 20], [1040, 662, 20], [750, 985, 17], [455, 655, 24], [985, 835, 20], [700, 860, 26], [905, 700, 17], [955, 960, 24], [1262, 935, 24], [1290, 770, 30],
  [420, 1010, 20], [775, 745, 20], [1235, 1030, 24], [690, 600, 40],
];
const LAIR_RADIUS = 14;
const GROVE = [842, 824];
/** A patch of land smaller than this is a scrap (tiles). */
const SCRAP = 160;
/** A patch of one of the special woods smaller than this becomes forest. */
const SMALL_WOOD = 1400;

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

/** Lays out the land in `g`, and returns it once more without the special points. `lairs`: [x, y] of every lair on the map. */
function addEldergrove({ g: map, W, H, C, lairs }) {
  const SIZE = W * H;
  const terrains = new Set([...Object.values(C), DUNE, 0xa39c92, CHALK, 0x96628f, 0x3a2d22, 0x85745e, 0x8b8f5a, 0xe2ba50]);
  // Works on the land without the special points: each has the most common terrain around it.
  const g = map.slice();
  const points = [];
  for (let i = 0; i < SIZE; i++) {
    if (terrains.has(map[i])) continue;
    const around = new Map();
    for (const d of [-W - 1, -W, -W + 1, -1, 1, W - 1, W, W + 1]) if (terrains.has(map[i + d])) around.set(map[i + d], (around.get(map[i + d]) ?? 0) + 1);
    g[i] = [...around].sort((a, b) => b[1] - a[1])[0][0];
    points.push(i);
  }
  const was = g.slice();
  const grass = new Set([C.grass, C.light, C.dark]);
  const special = new Set([BIRCH, PINE, ANCIENT, CHARRED]);
  const woods = new Set([C.forest, ...special]);
  const land = new Set([C.forest, ...grass]);
  const hot = new Set([C.hot, C.superHot, C.lava, C.ash, C.volcano]); // C.ash is a dead volcano
  const blocks = new Set([C.water, C.rock, C.volcano, C.ash, C.lava, C.snowMt, CHALK, C.house, C.wall, C.ship, C.door, ...woods]);
  const beside = (i) => [i - 1, i + 1, i - W, i + W];

  /** Steps to the nearest tile for which the test holds, up to `most`; 255 further away. */
  const stepsTo = (test, most) => {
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
  const reach = () => {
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

  // Which zone every tile is in: only these three matter.
  const zone = new Uint8Array(SIZE);
  for (let i = 0; i < SIZE; i++) zone[i] = 1 + ["Eldergrove", "Driftmoor Coast", "Delta Marsh", "Lava Lands", "Stonecrown"].indexOf(zoneAt("town", (i % W) * 10 + 5, Math.floor(i / W) * 10 + 5)?.name);
  const [ELDERGROVE, COAST, MARSH, LAVA_LANDS, STONECROWN] = [1, 2, 3, 4, 5];
  const ownLairs = lairs.filter(([x, y]) => zone[y * W + x] === ELDERGROVE);
  const inPlace = (i) => {
    const [x, y] = [i % W, Math.floor(i / W)];
    return PLACES.some(([a, b, r]) => Math.hypot(x - a, y - b) < r) || ownLairs.some(([a, b]) => Math.hypot(x - a, y - b) < LAIR_RADIUS);
  };
  const place = Uint8Array.from({ length: SIZE }, (_, i) => (inPlace(i) ? 1 : 0));

  const isPoint = new Uint8Array(SIZE);
  for (const i of points) isPoint[i] = 1;

  // The tiles this script lays out: the zone with a ragged edge around it (creatures in that edge keep the land around them), but not the starting zone, the coast, the town and Castaway Island.
  const mine = new Uint8Array(SIZE);
  {
    const toZone = stepsTo((i) => zone[i] === ELDERGROVE, 24);
    const toCoast = stepsTo((i) => zone[i] === COAST, 16);
    const toNeighbour = stepsTo((i) => isPoint[i] === 1 && zone[i] !== ELDERGROVE, 16);
    for (let y = 0; y < H; y++) {
      for (let x = 0; x < W; x++) {
        const i = y * W + x;
        const start = x >= 1448 && x <= 1672 && y >= 778 && y <= 977;
        const island = x > 460 && x < 560 && y > 1120 && y > 1135 - (x - 510) * 0.1;
        const town = Math.hypot((x - 1452) / 108, (y - 598) / 118) < 1;
        if (start || island || town || toCoast[i] < 16 || zone[i] === LAVA_LANDS) continue;
        if (zone[i] !== ELDERGROVE && toNeighbour[i] < 10 + soft(x, y, 13, 10) * 5) continue;
        if (zone[i] === MARSH && toZone[i] > 4 + soft(x, y, 20, 8) * 4) continue;
        if (toZone[i] < (zone[i] === ELDERGROVE ? 1 : 9 + soft(x, y, 26, 9) * 14)) mine[i] = 1;
      }
    }
  }
  /** Gives every tile the color that the function returns (nothing: it stays). */
  const paint = (colorOf) => {
    for (let i = 0; i < SIZE; i++) {
      if (!mine[i]) continue;
      const color = colorOf(g[i], i % W, Math.floor(i / W), i);
      if (color !== undefined) g[i] = color;
    }
  };
  /** Calls the function for every patch of tiles next to each other with the same value of `of`, if `counts` holds for its first tile. */
  const patches = (of, counts, use) => {
    const seen = new Uint8Array(SIZE);
    for (let start = 0; start < SIZE; start++) {
      if (seen[start] || !mine[start] || !counts(start)) continue;
      const tiles = [start];
      seen[start] = 1;
      for (let k = 0; k < tiles.length; k++) for (const j of beside(tiles[k])) if (j >= 0 && j < SIZE && !seen[j] && of(j) === of(start)) (seen[j] = 1), tiles.push(j);
      use(tiles);
    }
  };

  const before = reach();
  // Loose bits of rock and stone go; the mountains and the rocks of the shore stay.
  const loose = [];
  patches((i) => g[i], (i) => g[i] === C.rock || g[i] === C.stone, (tiles) => tiles.length < 700 && !tiles.some((i) => place[i]) && loose.push(...tiles));
  for (const i of loose) if (mine[i]) g[i] = C.forest;

  const toPoint = stepsTo((i) => isPoint[i] === 1, 12);
  const toFire = stepsTo((i) => hot.has(was[i]) && (zone[i] !== ELDERGROVE || was[i] === C.hot), 60);
  const toRock = stepsTo((i) => g[i] === C.rock && !place[i], 40);
  const toRoad = stepsTo((i) => was[i] === C.ground && !place[i], 40);
  const toBeach = stepsTo((i) => was[i] === C.sand && i % W < 830 && i / W > 1020, 50); // the beach in the south
  const toRiver = stepsTo((i) => was[i] === C.water && (zone[i] === ELDERGROVE || zone[i] === STONECROWN) && i / W < 1010 && i % W > 1000, 30);
  // The grove: the light grass around the ancient tree, and the path over it. Its shape is the arena of the fight.
  const grove = new Uint8Array(SIZE);
  {
    const todo = [870 * W + GROVE[0]];
    const seen = new Set(todo);
    while (todo.length) {
      const i = todo.pop();
      if (was[i] !== C.light && !(was[i] === C.ground && Math.hypot((i % W) - GROVE[0], Math.floor(i / W) - GROVE[1]) < 43)) continue;
      grove[i] = 1;
      for (const j of beside(i)) if (!seen.has(j)) seen.add(j), todo.push(j);
    }
  }
  const toGrove = stepsTo((i) => grove[i] === 1, 30);
  const fixed = (i) => place[i] === 1 || grove[i] === 1;

  // 1. Which wood grows where.
  const wood = new Int32Array(SIZE);
  for (let i = 0; i < SIZE; i++) {
    if (!mine[i]) continue;
    const [x, y] = [i % W, Math.floor(i / W)];
    const inOne = (list, s) => list.some((p, k) => inPatch(x, y, p, s + k * 3));
    const burnt = (toFire[i] < 34 + soft(x, y, 34, 31) * 26 && x < 830) || inOne(CHARRED_AT, 300) || (x > 345 && x < 545 && y < 628 + soft(x, y, 30, 33) * 18);
    if (burnt) wood[i] = CHARRED;
    else if (inOne(ANCIENT_AT, 330) || toGrove[i] < 22) wood[i] = ANCIENT;
    else if (inOne(BIRCH_AT, 360)) wood[i] = BIRCH;
    else if (inOne(PINE_AT, 390) || toRock[i] < 19 + soft(x, y, 30, 32) * 16 || (x < 790 && y > 1040 && toBeach[i] <= 48)) wood[i] = PINE;
    else wood[i] = C.forest;
  }
  // Between two special woods lies a strip of forest.
  {
    const other = (i) => beside(i).some((j) => wood[j] && wood[j] !== wood[i] && wood[j] !== C.forest);
    const borders = new Uint8Array(SIZE);
    for (let i = W; i < SIZE - W; i++) if (special.has(wood[i]) && other(i)) borders[i] = 1;
    const toBorder = stepsTo((i) => borders[i] === 1, 5);
    for (let i = 0; i < SIZE; i++) if (special.has(wood[i]) && toBorder[i] <= 5) wood[i] = C.forest;
  }
  patches((i) => wood[i], (i) => special.has(wood[i]), (tiles) => {
    if (tiles.length < SMALL_WOOD) for (const i of tiles) wood[i] = C.forest;
  });

  // 2. Where it is open: the trails of before, the edges of roads and river, the way to the beach, and the big open places.
  const open = new Uint8Array(SIZE);
  const floor = new Array(SIZE);
  const fits = (kind, w) => (kind === ASH ? w === CHARRED : kind === MOSS ? w !== CHARRED && w !== BIRCH : kind === FERN ? w !== CHARRED : kind === "grass" ? w !== CHARRED && w !== ANCIENT : true);
  for (let i = 0; i < SIZE; i++) {
    if (!mine[i] || !land.has(g[i]) || fixed(i)) continue;
    const [x, y] = [i % W, Math.floor(i / W)];
    const n = soft(x, y, 17, 41);
    const edge = toRoad[i] < 4.2 + n * 3.2 || toRiver[i] < 8 + soft(x, y, 24, 42) * 9 || toBeach[i] < 26 + soft(x, y, 30, 43) * 14 || toGrove[i] < 11 + n * 4;
    if ((grass.has(g[i]) && before[i]) || toPoint[i] < 4 || edge) open[i] = 1;
    OPEN_AT.forEach(([kind, patch], k) => {
      if (inPatch(x, y, patch, 500 + k * 3, 0.5, 18) && fits(kind, wood[i])) (open[i] = 1), (floor[i] = kind);
    });
  }
  // No steps of one tile along the trails, and no slivers of wood between them.
  for (let round = 0; round < 3; round++) {
    const more = [];
    for (let y = 2; y < H - 2; y++) {
      for (let x = 2; x < W - 2; x++) {
        const i = y * W + x;
        if (!mine[i] || open[i] || !land.has(g[i]) || place[i]) continue;
        let free = 0;
        for (let b = -2; b <= 2; b++) for (let a = -2; a <= 2; a++) if (open[i + b * W + a] || (!blocks.has(g[i + b * W + a]) && (!land.has(g[i + b * W + a]) || !mine[i + b * W + a]))) free++;
        if (free / 25 > 0.55) more.push(i);
      }
    }
    for (const i of more) open[i] = 1;
  }
  patches((i) => (open[i] || !blocks.has(g[i]) ? -1 : g[i]), (i) => !open[i] && land.has(g[i]) && !fixed(i), (tiles) => {
    if (tiles.length < 200) for (const i of tiles) if (mine[i]) open[i] = 1;
  });
  for (let i = 0; i < SIZE; i++) {
    if (!mine[i] || !open[i] || toRoad[i] <= 8 || toPoint[i] <= 6 || toGrove[i] <= 13 || place[i]) continue;
    const [x, y] = [i % W, Math.floor(i / W)];
    if (!CLUMPS.some((p, k) => inPatch(x, y, p, 700 + k * 3, 0.6, 9))) continue;
    // A creature that lives there keeps a way out, to the east.
    const wayOut = points.some((p) => x > (p % W) - 6 && x < (p % W) + 42 && Math.abs(y - Math.floor(p / W)) < 5 + (x - (p % W)) * 0.35);
    if (!wayOut) open[i] = 0;
  }

  // 3. The woods and the floors.
  paint((c, x, y, i) => (land.has(c) && !fixed(i) ? (open[i] ? C.dark : wood[i]) : undefined));
  const isOpen = (i) => open[i] === 1 && !place[i] && !woods.has(g[i]);
  paint((c, x, y, i) => (isOpen(i) ? C.dark : undefined));
  const toWood = stepsTo((i) => woods.has(g[i]) && !place[i], 30);
  paint((c, x, y, i) => {
    if (!isOpen(i)) return;
    const n = soft(x, y, 15, 61);
    if (toBeach[i] <= 40) {
      const far = toBeach[i] + n * 5;
      return far < 8 + soft(x, y, 30, 62) * 7 && toRoad[i] > 2 ? DUNE : far < 15 ? C.light : far < 21 ? C.grass : C.dark;
    }
    if (toGrove[i] <= 5 + n * 2) return C.grass;
    if (toGrove[i] < 9) return C.dark;
    if (wood[i] === CHARRED) return ASH;
    if (floor[i] === FERN && toRoad[i] > 2.6 + n * 2) return FERN;
    if (floor[i] === MOSS || wood[i] === ANCIENT) return MOSS;
    const meadow = floor[i] === "grass" || wood[i] === BIRCH || wood[i] === C.forest;
    return meadow && toWood[i] > 4.5 + n * 3 ? C.grass : C.dark;
  });
  // Dark grass between the floors, and ash along the fire.
  for (let round = 0; round < 2; round++) {
    const toAsh = stepsTo((i) => g[i] === ASH, 12);
    const toSoft = stepsTo((i) => g[i] === MOSS || g[i] === FERN, 12);
    const toHot = stepsTo((i) => hot.has(g[i]), 12);
    paint((c, x, y, i) => {
      if (fixed(i)) return;
      const n = soft(x, y, 13, 63);
      if ((c === MOSS || c === FERN) && toAsh[i] < 5) return C.dark;
      if ((c === C.grass || c === C.light) && (toAsh[i] < 6 + n * 3 || toSoft[i] < 4 + n * 2.5)) return C.dark;
      if (grass.has(c) && toHot[i] < 4) return ASH;
    });
  }
  // Light grass only in the middle of a wide meadow: next to the grove it would be part of the arena.
  const toOther = stepsTo((i) => ![C.grass, C.ground, C.light].includes(g[i]), 30);
  paint((c, x, y, i) => {
    const meadow = (floor[i] === "grass" || was[i] === C.light) && toGrove[i] > 25 && toRiver[i] > 20;
    return c === C.grass && meadow && toOther[i] > 7 + soft(x, y, 20, 64) * 4 && !place[i] ? C.light : undefined;
  });

  // 4. Scraps take what lies around them; no way is closed off by it.
  const nature = new Set([...woods, ...grass, MOSS, FERN, ASH, DUNE]);
  for (let round = 0; round < 4; round++) {
    const change = [];
    patches((i) => g[i], (i) => nature.has(g[i]) && !grove[i], (tiles) => {
      if (tiles.length >= SCRAP || tiles.some((i) => place[i])) return;
      const own = new Set(tiles);
      const isWood = woods.has(g[tiles[0]]);
      const around = new Map();
      for (const i of tiles) for (const j of beside(i)) if (!own.has(j) && nature.has(g[j]) && (isWood || !woods.has(g[j])) && g[j] !== DUNE) around.set(g[j], (around.get(g[j]) ?? 0) + 1);
      const most = [...around].sort((a, b) => b[1] - a[1])[0];
      if (most) change.push([tiles, most[0]]);
    });
    for (const [tiles, color] of change) for (const i of tiles) if (mine[i]) g[i] = color;
  }
  // The last touches along the borders.
  paint((c, x, y, i) => (special.has(c) && beside(i).some((j) => special.has(g[j]) && g[j] !== c) ? C.forest : undefined));
  for (let round = 0; round < 2; round++) {
    const toDark = stepsTo((i) => [C.dark, MOSS, FERN, ASH].includes(g[i]), 8);
    paint((c, x, y, i) => (c === C.light && !fixed(i) && toDark[i] < 4 && toBeach[i] > 40 ? C.grass : undefined));
  }
  const toTrees = stepsTo((i) => woods.has(g[i]) && !place[i], 6);
  paint((c, x, y, i) => (c === C.grass && !fixed(i) && toTrees[i] < 3 ? C.dark : undefined));
  const toFloor = stepsTo((i) => [MOSS, FERN, ASH].includes(g[i]), 4);
  paint((c, x, y, i) => (c === C.grass && !fixed(i) && toFloor[i] < 3 && toGrove[i] > 6 ? C.dark : undefined));

  // 5. Every special point that could be reached still can be.
  const after = reach();
  for (const i of points) if (before[i] && !after[i]) throw new Error(`the special point at ${i % W}, ${Math.floor(i / W)} is closed off`);
  const count = (color) => g.reduce((n, c) => n + (c === color ? 1 : 0), 0);
  console.log("eldergrove: birch", count(BIRCH), "pine", count(PINE), "ancient", count(ANCIENT), "charred", count(CHARRED), "moss", count(MOSS), "fern", count(FERN), "ash", count(ASH));
  for (let i = 0; i < SIZE; i++) if (!isPoint[i]) map[i] = g[i];
  return g;
}

module.exports = { addEldergrove };
