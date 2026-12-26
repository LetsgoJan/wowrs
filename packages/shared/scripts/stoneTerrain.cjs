/*
 * Lays out the land of Stonecrown (see Stonecrown in docs/DESIGN.md), the last one, after frostTerrain.cjs. The river, the lake, the roads,
 * the places and the creatures stay as they are; the land between them is laid out anew in big areas:
 * - slopes of scree and mountain meadows, with ranges of mountains and of layered rock between them;
 * - stone around the places, and dark grass with pines along the south, towards Eldergrove;
 * - scree towards the fire and tundra towards the snow, so that nothing green lies next to fire or snow.
 * What closed Stonecrown off from its neighbours goes on doing so.
 */
const { zoneAt } = require("../src/zones.ts");
const { soft, inPatch, stepsOver, reachOf, withoutPoints } = require("./landTools.cjs");

const [PINE, BIRCH, MOSS, HEATH, ASH] = [0x1c4a3f, 0x7d7a3a, 0x6b7430, 0x96628f, 0x8e8882];
const [TUNDRA, SNOW_PINE, ICEFALL] = [0x9c8466, 0x5b8a80, 0x5a9fc4];
const [CINDER, SULFUR, BASALT, CRUST, OBSIDIAN] = [0x574b47, 0xc4b13c, 0x6f6d75, 0x2b2b36, 0x4b3f78];
const [SCREE, MEADOW, LAYERED] = [0xb8a68e, 0x86a860, 0x7a5c48];
/** The other kinds of land that the scripts before this one make. */
const OTHERS = [
  0x1a1614, 0xc9ac74, 0x2d3b12, 0x2f7d52, 0xd9b85c, 0xf4f0e4, 0x3a2d22, 0x85745e, 0x8b8f5a, 0xe2ba50, 0x35483f, 0xa3a03c, 0x7ea24a, 0x5e6a2a, 0xb3a14e, 0x8fb04a, 0xa39c92,
];
const OTHER_BLOCKS = [0x1a1614, 0x2d3b12, 0xf4f0e4, 0x35483f, 0x5e6a2a];

/** The big areas: [middle x, y, half width, half height] of rough patches (tiles). */
const MOUNTAINS_AT = [
  [905, 240, 20, 60], [860, 300, 50, 20], [1020, 365, 24, 20], [1010, 440, 22, 34], [1150, 340, 46, 18], [1200, 390, 26, 40],
  [1050, 540, 30, 24], [930, 400, 22, 34], [750, 300, 24, 36], [800, 400, 30, 18], [870, 545, 34, 18], [1160, 470, 26, 20],
  [1400, 170, 20, 30], [1450, 280, 24, 16], [1410, 330, 30, 20], [1345, 385, 20, 40], [1650, 250, 34, 18], [1720, 290, 34, 16],
  [1640, 340, 26, 24], [1600, 600, 40, 60], [1690, 180, 24, 14], [760, 500, 24, 20], [980, 600, 20, 16], [1090, 470, 16, 26],
  [1470, 370, 24, 30], [720, 540, 16, 30], [930, 470, 10, 24], [760, 350, 44, 18], [722, 405, 26, 16], [1080, 245, 34, 16],
  [1060, 505, 64, 18], [1000, 548, 34, 22], [1150, 510, 30, 18], [1360, 330, 22, 26], [1472, 250, 28, 28], [1430, 372, 54, 18],
  [990, 665, 34, 16], [900, 600, 28, 16], [830, 440, 20, 30], [1085, 350, 34, 14], [960, 400, 16, 30], [1230, 280, 24, 14],
  [1690, 240, 30, 16], [815, 215, 30, 16],
];
const LAYERED_AT = [
  [835, 28, 85, 30], [760, 80, 40, 30], [790, 135, 20, 16], [900, 120, 16, 40], [1130, 190, 34, 26], [1200, 190, 24, 30],
  [1120, 225, 30, 14], [960, 340, 20, 34], [820, 240, 24, 18], [1000, 250, 18, 24], [1130, 365, 26, 14], [1760, 250, 26, 20],
  [1610, 300, 26, 26], [1430, 200, 14, 20], [1420, 390, 20, 16], [840, 395, 22, 14], [1600, 520, 24, 30], [790, 470, 14, 18],
  [860, 528, 54, 18], [1755, 190, 30, 22], [1650, 215, 34, 22], [950, 215, 18, 36], [770, 420, 34, 16], [1040, 440, 24, 20],
  [1130, 470, 30, 14], [1330, 270, 16, 30], [720, 470, 20, 30], [920, 320, 16, 24],
];
const PINES_AT = [
  [1120, 545, 44, 34], [1180, 440, 18, 36], [1020, 630, 44, 24], [930, 580, 30, 26], [840, 610, 40, 24], [1340, 330, 24, 20],
  [1480, 320, 20, 22], [1650, 300, 20, 20], [1770, 290, 20, 18], [1010, 480, 14, 26], [1230, 330, 26, 20], [760, 600, 24, 30],
  [1640, 640, 26, 36], [1070, 250, 26, 14], [940, 665, 64, 26], [860, 655, 34, 22], [1085, 655, 44, 22], [1040, 700, 50, 24],
  [1130, 600, 30, 34],
];
const MEADOWS_AT = [
  [840, 200, 76, 46], [1120, 425, 100, 62], [1140, 280, 110, 26], [1400, 270, 90, 70], [1400, 345, 90, 30], [1720, 230, 100, 60],
  [1700, 320, 60, 40], [840, 510, 76, 28], [1040, 270, 40, 16],
];
const DARK_AT = [
  [900, 620, 130, 60], [1070, 600, 130, 66], [1190, 540, 40, 60], [1600, 660, 60, 60], [1060, 690, 110, 60], [1320, 330, 34, 24],
  [960, 690, 90, 50],
];
const STONE_AT = [[860, 455, 64, 46], [985, 515, 50, 40], [1060, 310, 50, 30], [850, 115, 50, 40]];
/** The special places and the lairs keep their land: [middle x, y, half width, half height]. */
const PLACES = [
  [1052, 310, 34, 24], [1035, 308, 14, 14], [1380, 237, 44, 34], [985, 515, 36, 26], [860, 456, 38, 32], [850, 110, 32, 28],
  [981, 389, 22, 17], [1092, 395, 28, 20], [753, 446, 20, 15], [1713, 381, 20, 16], [790, 560, 24, 17], [728, 350, 14, 16],
  [1040, 660, 25, 21],
];
/** The roads of stone that come from Frostpeak: [left, top, right, bottom] (tiles). */
const STONE_ROADS = [[1228, -1, 1310, 330], [1470, 290, 1500, 330]];
/** The road over the pass has an edge of stone: [left, top, right, bottom]. */
const PASS = [890, -1, 1030, 570];
/** All of it lies between these columns, above this row (tiles). */
const [WEST, EAST, SOUTH] = [660, 1840, 760];

/** Lays out the land in `g`, and returns it once more without the special points. */
function addStone({ g: map, W, H, C }) {
  const SIZE = W * H;
  const END = SOUTH * W;
  const known = [...Object.values(C), PINE, BIRCH, MOSS, HEATH, ASH, TUNDRA, SNOW_PINE, ICEFALL, CINDER, SULFUR, BASALT, CRUST, OBSIDIAN, SCREE, MEADOW, LAYERED, ...OTHERS];
  const { g, points } = withoutPoints(map, new Set(known), W);
  const was = g.slice();
  const xOf = (i) => i % W;
  const yOf = (i) => Math.floor(i / W);
  const inBox = (i, [left, top, right, bottom]) => xOf(i) > left && xOf(i) < right && yOf(i) > top && yOf(i) < bottom;
  const inReach = (i) => i < END && xOf(i) > WEST && xOf(i) < EAST;

  const blocks = new Set([C.water, C.rock, C.volcano, C.ash, C.lava, C.snowMt, C.forest, C.house, C.wall, C.ship, C.door, PINE, BIRCH, SNOW_PINE, ICEFALL, BASALT, LAYERED, ...OTHER_BLOCKS]);
  const hard = new Set([C.rock, C.snowMt, LAYERED, PINE]);
  const fire = new Set([C.hot, C.superHot, C.lava, C.ash, C.volcano, CINDER, SULFUR, BASALT, CRUST, OBSIDIAN, ASH]);
  const white = new Set([C.snow, C.snowGr, C.snowMt, C.ice, SNOW_PINE, ICEFALL]);
  const pale = new Set([C.forest, C.grass, C.light, BIRCH, MOSS, HEATH]);
  const soils = new Set([C.rock, C.snowMt, LAYERED, PINE, SCREE, MEADOW, C.dark, C.stone, C.forest]);
  const beside = (i) => [xOf(i) > 0 ? i - 1 : -1, xOf(i) < W - 1 ? i + 1 : -1, i - W, i + W].filter((j) => j >= 0 && j < SIZE);
  const stepsTo = (test, most) => stepsOver(W, H, test, most);
  const reach = () => reachOf(g, blocks, W, H);
  /** The patches of tiles for which the test holds; `same` says if two neighbours belong together. */
  const patches = (test, same = () => true) => {
    const seen = new Uint8Array(SIZE);
    const found = [];
    for (let start = 0; start < END; start++) {
      if (seen[start] || !inReach(start) || !test(start)) continue;
      const tiles = [start];
      seen[start] = 1;
      for (let k = 0; k < tiles.length; k++) for (const j of beside(tiles[k])) if (!seen[j] && test(j) && same(j, start)) (seen[j] = 1), tiles.push(j);
      found.push(tiles);
    }
    return found;
  };
  /** The color that is counted most, or nothing. */
  const most = (count) => [...count].sort((a, b) => b[1] - a[1])[0]?.[0];

  const own = new Uint8Array(SIZE);
  const place = new Uint8Array(SIZE);
  const inFrostpeak = new Uint8Array(SIZE);
  for (let i = 0; i < END; i++) {
    if (!inReach(i)) continue;
    const zone = zoneAt("town", xOf(i) * 10 + 5, yOf(i) * 10 + 5)?.name;
    own[i] = zone === "Stonecrown" ? 1 : 0;
    inFrostpeak[i] = zone === "Frostpeak" ? 1 : 0;
    if (PLACES.some(([a, b, u, v]) => Math.hypot((xOf(i) - a) / u, (yOf(i) - b) / v) < 0.86 + soft(xOf(i), yOf(i), 19, 5) * 0.38)) place[i] = 1;
  }
  const before = reach();
  const isPoint = new Uint8Array(SIZE);
  for (const i of points) isPoint[i] = 1;

  const toGround = stepsTo((i) => was[i] === C.ground || was[i] === C.pier, 20);
  const road = new Uint8Array(SIZE);
  for (let i = 0; i < END; i++) {
    if (!own[i] || was[i] !== C.stone) continue;
    if (STONE_ROADS.some((box) => inBox(i, box)) || (inBox(i, PASS) && toGround[i] < 5 + soft(xOf(i), yOf(i), 14, 8) * 4)) road[i] = 1;
  }
  const bigRock = new Uint8Array(SIZE);
  for (const tiles of patches((i) => was[i] === C.rock)) if (tiles.length > 150) for (const i of tiles) bigRock[i] = 1;
  const toOwn = stepsTo((i) => own[i] === 1, 20);
  /** The tiles this script lays out: Stonecrown, and the mountains just outside it. */
  const mine = new Uint8Array(SIZE);
  for (let i = 0; i < END; i++) {
    if (!inReach(i) || place[i] || road[i]) continue;
    if (own[i]) mine[i] = was[i] === C.rock ? bigRock[i] : [C.stone, C.grass, C.dark, C.light, C.forest, C.snowMt].includes(was[i]) ? 1 : 0;
    else mine[i] = bigRock[i] && toOwn[i] < 8 + soft(xOf(i), yOf(i), 23, 9) * 8 ? 1 : 0;
  }
  /** Gives every tile the color that the function returns (nothing: it stays). It gets the color, the tile and some noise. */
  const paint = (colorOf) => {
    const change = [];
    for (let i = 0; i < END; i++) {
      if (!mine[i]) continue;
      const color = colorOf(g[i], i, soft(xOf(i), yOf(i), 11, 63));
      if (color !== undefined) change.push([i, color]);
    }
    for (const [i, color] of change) g[i] = color;
  };

  const toPoint = stepsTo((i) => isPoint[i] === 1, 18);
  const toRoad = stepsTo((i) => road[i] === 1 || was[i] === C.ground || was[i] === C.pier, 14);
  const toPlace = stepsTo((i) => place[i] === 1, 14);
  const toOutside = stepsTo((i) => !own[i], 40);
  const toFire = stepsTo((i) => !mine[i] && fire.has(was[i]), 30);
  const toSnow = stepsTo((i) => white.has(was[i]) && !(own[i] && was[i] === C.snowMt), 30);
  const toGreen = stepsTo((i) => !mine[i] && !own[i] && (pale.has(was[i]) || was[i] === C.dark), 40);

  // 1. What lies where.
  const inOne = (list, x, y, s, rough = 0.55, bend = 20) => list.some((p, k) => inPatch(x, y, p, s + k * 3, rough, bend));
  paint((_, i) => {
    const [x, y] = [xOf(i), yOf(i)];
    const [n, m] = [soft(x, y, 17, 41), soft(x, y, 44, 45)];
    const shut = blocks.has(was[i]);
    if (!own[i]) return C.rock;
    if (was[i] === C.snowMt) return toSnow[i] < 4 + n * 7 + m * 9 ? C.snowMt : C.rock;
    if (shut && toOutside[i] < Math.max(4, 6 + n * 4 + m * 6)) return C.rock;
    const wayOut = toOutside[i] < 20 && !shut;
    const mayBlock = !wayOut && toPoint[i] > 7 + soft(x, y, 7, 81) * 9 && toRoad[i] > 4 + n * 2 && toPlace[i] > 4;
    if (mayBlock && inOne(LAYERED_AT, x, y, 700)) return LAYERED;
    if (mayBlock && inOne(MOUNTAINS_AT, x, y, 300)) return C.rock;
    const nearFire = toFire[i] < 14 + n * 5 + m * 8;
    if (mayBlock && !nearFire && toSnow[i] > 8 && inOne(PINES_AT, x, y, 360)) return PINE;
    if (nearFire) return SCREE;
    if (inOne(STONE_AT, x, y, 540)) return C.stone;
    if (inOne(DARK_AT, x, y, 480) || toGreen[i] < 8 + n * 5 + m * 6) return C.dark;
    return inOne(MEADOWS_AT, x, y, 620, 0.4, 14) ? MEADOW : SCREE;
  });

  // 2. Smooth edges, strips between what may not touch, and scraps that join what lies around them.
  const smooth = () =>
    paint((_, i) => {
      const count = new Map();
      for (let b = -1; b < 2; b++) {
        for (let a = -1; a < 2; a++) {
          const j = i + b * W + a;
          if (j >= 0 && mine[j] && g[j] !== C.snowMt) count.set(g[j], (count.get(g[j]) ?? 0) + 1);
        }
      }
      for (const [color, n] of count) if (n >= 6) return color;
    });
  const joinScraps = (least) => {
    for (let round = 0; round < 5; round++) {
      let changed = false;
      for (const tiles of patches((i) => soils.has(g[i]), (i, start) => g[i] === g[start])) {
        const c = g[tiles[0]];
        if (tiles.length >= least || !tiles.some((i) => mine[i])) continue;
        const around = new Map();
        const look = (fits) => {
          for (const i of tiles) for (const j of beside(i)) if (g[j] !== c && soils.has(g[j]) && fits(g[j])) around.set(g[j], (around.get(g[j]) ?? 0) + 1);
        };
        look((color) => !hard.has(color));
        if (around.size === 0) look((color) => hard.has(color));
        const color = most(around);
        if (color === undefined) continue;
        for (const i of tiles) if (mine[i]) g[i] = color;
        changed = true;
      }
      if (!changed) return;
    }
  };
  const addStrips = () => {
    const toStone = stepsTo((i) => !road[i] && g[i] === C.stone, 8);
    paint((c, i, n) => (c === MEADOW && toStone[i] < 4 + n * 1.5 ? SCREE : undefined));
    const toPale = stepsTo((i) => pale.has(g[i]) && !place[i], 8);
    paint((c, i, n) => ([MEADOW, SCREE, C.stone].includes(c) && toPale[i] < 4 + n * 1.5 ? C.dark : undefined));
    const toHeat = stepsTo((i) => fire.has(g[i]), 8);
    paint((c, i, n) => ([MEADOW, C.dark, PINE].includes(c) && toHeat[i] < 4 + n * 1.5 ? SCREE : undefined));
    const toWhite = stepsTo((i) => white.has(g[i]), 8);
    paint((c, i, n) => {
      if ((c === MEADOW || c === C.dark) && toWhite[i] < 5 + n * 1.5) return TUNDRA;
      if (c === PINE && toWhite[i] < 5 + n) return C.rock;
    });
  };
  for (let round = 0; round < 3; round++) smooth();
  joinScraps(220);
  for (let round = 0; round < 2; round++) addStrips(), joinScraps(150);

  // 3. A valley to every creature that is closed in: a winding one, that goes around the thickest parts.
  const openValleys = () => {
    for (let round = 0; round < 60; round++) {
      const now = reach();
      const lost = points.find((i) => before[i] && !now[i]);
      if (lost === undefined) return;
      const from = new Map([[lost, -1]]);
      const cost = new Map([[lost, 0]]);
      const line = [[lost]];
      let end = -1;
      for (let d = 0; d < line.length && end < 0; d++) {
        for (const i of line[d] ?? []) {
          if (cost.get(i) !== d) continue;
          if (now[i]) {
            end = i;
            break;
          }
          for (const j of beside(i)) {
            if (!mine[j] && blocks.has(g[j])) continue;
            const c = d + 1 + Math.round(Math.abs(soft(xOf(j), yOf(j), 18, 77)) * 14) + (hard.has(g[j]) ? 2 : 0);
            if (cost.get(j) <= c) continue;
            cost.set(j, c);
            from.set(j, i);
            (line[c] ??= []).push(j);
          }
        }
      }
      const path = [];
      const floors = new Map();
      for (let i = end; i >= 0; i = from.get(i)) {
        path.push(i);
        if ([SCREE, MEADOW, C.dark, C.stone].includes(g[i])) floors.set(g[i], (floors.get(g[i]) ?? 0) + 1);
      }
      const floor = most(floors) ?? SCREE;
      for (const i of path) {
        const wide = 3.6 + soft(xOf(i), yOf(i), 13, 78) * 2.6;
        for (let b = -6; b <= 6; b++) for (let a = -6; a <= 6; a++) if (Math.hypot(a, b) <= wide && mine[i + b * W + a] && hard.has(g[i + b * W + a])) g[i + b * W + a] = floor;
      }
    }
  };
  openValleys();
  addStrips();
  joinScraps(130);
  openValleys();
  addStrips();

  // 4. What the other scripts left on this side: loose snow, tundra and grass join the land around them.
  const change = (test, color) => {
    for (let i = 0; i < END; i++) if (own[i] && !road[i] && test(i, soft(xOf(i), yOf(i), 11, 63))) g[i] = color;
  };
  change((i) => place[i] && !isPoint[i] && (yOf(i) > 330 || xOf(i) < 1000) && [C.grass, C.dark, C.light].includes(g[i]), C.stone);
  change((i) => place[i] && !isPoint[i] && [C.grass, C.dark, C.light].includes(g[i]), MEADOW); // what is left, at the lake
  change((i) => place[i] && g[i] === C.forest, C.rock);
  const toFrost = stepsTo((i) => inFrostpeak[i] === 1 || was[i] === C.ice, 14);
  change((i, n) => !place[i] && (g[i] === C.snowGr || g[i] === C.snow) && toFrost[i] > 3 + n * 3, TUNDRA);
  const toSoftSnow = stepsTo((i) => [C.snowGr, C.snow, C.ice].includes(g[i]), 6);
  for (let i = 0; i < END; i++) if ((own[i] || mine[i]) && g[i] === C.rock && toSoftSnow[i] < 4) g[i] = C.snowMt;
  const toIce = stepsTo((i) => g[i] === C.ice, 6);
  change((i) => g[i] === TUNDRA && toIce[i] < 4, C.snowGr);
  for (const tiles of patches((i) => g[i] === TUNDRA)) {
    if (tiles.length >= 200 || !tiles.some((i) => own[i])) continue;
    const around = tiles.flatMap(beside).map((j) => g[j]);
    const floors = new Map();
    for (const c of around) if ([SCREE, MEADOW, C.dark].includes(c)) floors.set(c, (floors.get(c) ?? 0) + 1);
    if (floors.size > 0 && !around.some((c) => white.has(c) && c !== C.snowMt)) for (const i of tiles) g[i] = most(floors);
  }
  const toGrass = stepsTo((i) => g[i] === C.grass || g[i] === C.light, 6);
  change((i) => (g[i] === C.stone || g[i] === SCREE) && toGrass[i] < 4, C.dark);
  const toForest = stepsTo((i) => g[i] === C.forest, 5);
  change((i) => g[i] === C.grass && toForest[i] < 4, C.dark);

  const toWhite = stepsTo((i) => white.has(g[i]), 6);
  change((i) => [MEADOW, C.dark, C.grass, C.light].includes(g[i]) && toWhite[i] < 4, TUNDRA);

  // 5. Land that nobody can reach becomes mountain, and every special point stands in the land around it.
  const covered = reach();
  for (const tiles of patches((i) => mine[i] === 1 && !blocks.has(g[i]) && !covered[i])) if (tiles.length > 20 && !tiles.some((i) => isPoint[i])) for (const i of tiles) g[i] = C.rock;
  for (const i of points) {
    if (!own[i] && !mine[i]) continue;
    const around = new Map();
    for (const j of beside(i)) around.set(g[j], (around.get(g[j]) ?? 0) + 1);
    g[i] = most(around);
  }
  const after = reach();
  for (const i of points) if (before[i] && !after[i]) throw new Error(`the special point at ${xOf(i)}, ${yOf(i)} is closed off`);
  const count = (color) => g.reduce((n, c) => n + (c === color ? 1 : 0), 0);
  console.log("stone: scree", count(SCREE), "mountain meadow", count(MEADOW), "layered rock", count(LAYERED));
  for (let i = 0; i < SIZE; i++) if (!isPoint[i]) map[i] = g[i];
  return g;
}

module.exports = { addStone };
