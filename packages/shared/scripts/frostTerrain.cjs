/*
 * Lays out the land of Frostpeak (see Frostpeak in docs/DESIGN.md), after fireTerrain.cjs. The river, the lakes, the ice, the roads,
 * the places and the creatures stay as they are; the land between them is laid out anew:
 * - the Icefall (walls of ice) around the glacier, the Snowfields, the Mammoth Plain, the Frozen Valley and the Giant's Snow, with
 *   woods of snowy pines and ranges of mountains between them;
 * - tundra between the snow and the land of the neighbours, so that snow never lies next to grass, anywhere on the map;
 * - the snow around the frozen lake belongs to it, although that is in no zone.
 * The nest of the Dragon was here, with a road to it: that moved to the Fire Lands (see fireTerrain.cjs), and there is snow now.
 */
const { zoneAt } = require("../src/zones.ts");
const { soft, inPatch, stepsOver, reachOf, withoutPoints } = require("./landTools.cjs");

const [PINE, HEATH, SHINGLE] = [0x1c4a3f, 0x96628f, 0xa39c92];
const [TUNDRA, SNOW_PINE, ICEFALL] = [0x9c8466, 0x5b8a80, 0x5a9fc4];
/** The other kinds of land that the scripts before this one make. */
const OTHERS = [
  0x7d7a3a, 0x1a1614, 0x8e8882, 0xc9ac74, 0x6f6d75, 0x574b47, 0xc4b13c, 0x2b2b36, 0x4b3f78, 0x2d3b12, 0x6b7430, 0x2f7d52, 0xd9b85c, 0xf4f0e4, 0x3a2d22, 0x85745e,
  0x8b8f5a, 0xe2ba50, 0x35483f, 0xa3a03c, 0x7ea24a, 0x5e6a2a, 0xb3a14e, 0x8fb04a,
];
const OTHER_BLOCKS = [0x7d7a3a, 0x1a1614, 0x6f6d75, 0x2d3b12, 0xf4f0e4, 0x35483f, 0x5e6a2a];

/** The big areas: [middle x, y, half width, half height] of rough patches (tiles). */
const MOUNTAINS_AT = [
  [1090, 18, 130, 20], [1330, 16, 120, 22], [1470, 14, 70, 20], [1640, 8, 60, 12], [1780, 20, 60, 24], [1910, 40, 50, 60],
  [960, 110, 36, 60], [985, 190, 30, 30], [1270, 95, 24, 34], [1300, 195, 50, 16], [1465, 110, 50, 22], [1450, 165, 30, 40],
  [1590, 150, 34, 24], [1600, 235, 30, 40], [1500, 270, 24, 40], [1720, 185, 60, 16], [1770, 75, 20, 20], [1840, 170, 50, 18],
  [1930, 170, 40, 30], [1850, 250, 20, 40], [1940, 260, 30, 30], [1590, 340, 44, 24], [1500, 350, 20, 30], [1420, 40, 40, 16],
  [1660, 130, 30, 12], [1090, 215, 40, 14], [1010, 50, 16, 30], [1030, 20, 40, 20], [1345, 120, 20, 12], [1690, 120, 16, 10],
];
const ICEFALL_AT = [[1105, 48, 90, 16], [1015, 80, 16, 50], [1205, 85, 22, 32], [1115, 185, 54, 12]];
const PINES_AT = [
  [1340, 60, 50, 28], [1400, 140, 30, 24], [1560, 225, 34, 60], [1480, 310, 28, 34], [1620, 55, 36, 24], [1640, 170, 30, 30],
  [1420, 75, 30, 14], [1560, 360, 50, 16], [1625, 420, 18, 44], [1560, 480, 36, 18], [1880, 290, 40, 16], [1760, 55, 16, 30],
  [1850, 62, 34, 20],
];
const TUNDRA_AT = [
  [1050, 235, 70, 34], [1235, 190, 40, 40], [1290, 240, 60, 46], [1660, 300, 60, 50], [1540, 395, 70, 30], [1510, 430, 24, 60],
  [1560, 515, 60, 50], [1840, 300, 60, 40], [1790, 210, 40, 30], [1370, 190, 40, 30], [1880, 270, 60, 30],
];
const DRIFTS_AT = [
  [1250, 70, 20, 14], [1320, 125, 30, 12], [1610, 95, 34, 10], [1730, 85, 20, 12], [1580, 275, 16, 24], [1510, 95, 12, 14],
  [1880, 190, 24, 12], [1060, 205, 24, 10], [1200, 150, 18, 10], [1868, 108, 18, 9],
];
/** The hot spring: grass, but with tundra around it. */
const SPRING = [1290, 232, 30, 23];
/** The special places and the lairs keep their land: [middle x, y, half width, half height]. */
const PLACES = [
  [968, 12, 70, 26], [1520, 165, 44, 38], [1222, 45, 27, 19], [1690, 55, 37, 22], [1895, 220, 31, 25], [1290, 232, 30, 23],
  [1545, 515, 25, 21], [1560, 30, 21, 15], [1784, 117, 20, 14], [1881, 135, 20, 16], [1483, 222, 20, 14],
];
/** Where the nest of the Dragon was, and the road to it: [left, top, right, bottom] (tiles). */
const OLD_NEST = [1842, 84, 47];
const OLD_NEST_ROAD = [1697, 72, 1812, 104];
/** The path of the mine is as wide as a clearing: [left, top, right, bottom]. */
const WIDE_PATH = [1236, 240, 1305, 312];
/** All of it lies in this corner of the map (tiles). */
const [WEST, SOUTH] = [880, 640];

/** Lays out the land in `g`, and returns it once more without the special points. */
function addFrost({ g: map, W, H, C }) {
  const SIZE = W * H;
  const END = SOUTH * W;
  const { g, points } = withoutPoints(map, new Set([...Object.values(C), PINE, HEATH, SHINGLE, TUNDRA, SNOW_PINE, ICEFALL, ...OTHERS]), W);
  const xOf = (i) => i % W;
  const yOf = (i) => Math.floor(i / W);
  const inBox = (i, [left, top, right, bottom]) => xOf(i) > left && xOf(i) < right && yOf(i) > top && yOf(i) < bottom;
  const oldNest = (i) => Math.hypot(xOf(i) - OLD_NEST[0], yOf(i) - OLD_NEST[1]) < OLD_NEST[2];
  for (let i = 0; i < END; i++) if ((oldNest(i) && g[i] !== C.snowMt) || (inBox(i, OLD_NEST_ROAD) && g[i] === C.stone)) g[i] = C.snowGr;

  const was = g.slice();
  const blocks = new Set([C.water, C.rock, C.volcano, C.ash, C.lava, C.snowMt, C.forest, C.house, C.wall, C.ship, C.door, PINE, SNOW_PINE, ICEFALL, ...OTHER_BLOCKS]);
  const hard = new Set([C.snowMt, C.rock, SNOW_PINE, ICEFALL]);
  const white = new Set([C.snow, C.snowGr, C.snowMt, C.ice]);
  const green = new Set([C.grass, C.light, C.dark]);
  const soils = new Set([C.snow, C.snowGr, C.snowMt, TUNDRA, SNOW_PINE, ICEFALL]);
  const beside = (i) => [xOf(i) > 0 ? i - 1 : -1, xOf(i) < W - 1 ? i + 1 : -1, i - W, i + W].filter((j) => j >= 0 && j < SIZE);
  const stepsTo = (test, most) => stepsOver(W, H, test, most);
  const reach = () => reachOf(g, blocks, W, H);
  /** The patches of tiles for which the test holds; `same` says if two neighbours belong together. */
  const patches = (test, same = () => true) => {
    const seen = new Uint8Array(SIZE);
    const found = [];
    for (let start = 0; start < END; start++) {
      if (seen[start] || xOf(start) <= WEST || !test(start)) continue;
      const tiles = [start];
      seen[start] = 1;
      for (let k = 0; k < tiles.length; k++) for (const j of beside(tiles[k])) if (!seen[j] && test(j) && same(j, start)) (seen[j] = 1), tiles.push(j);
      found.push(tiles);
    }
    return found;
  };

  /** Frostpeak, and the snow around the frozen lake. */
  const own = new Uint8Array(SIZE);
  for (let i = 0; i < END; i++) {
    if (xOf(i) <= WEST) continue;
    const lake = inBox(i, [1470, 370, 1650, 490]) && white.has(was[i]);
    const corner = inBox(i, [1500, 378, 1540, 414]) && [C.rock, C.dark, C.grass, C.snowMt, C.snowGr].includes(was[i]);
    if (lake || corner || zoneAt("town", xOf(i) * 10 + 5, yOf(i) * 10 + 5)?.name === "Frostpeak") own[i] = 1;
  }
  const inPlace = (i) => PLACES.some(([a, b, u, v]) => Math.hypot((xOf(i) - a) / u, (yOf(i) - b) / v) < 0.86 + soft(xOf(i), yOf(i), 19, 5) * 0.38);
  const place = Uint8Array.from({ length: SIZE }, (_, i) => (i < END && xOf(i) > WEST && inPlace(i) ? 1 : 0));
  const before = reach();

  // The roads of stone stay; the clearings of stone become snow or tundra.
  const inStone = stepsTo((i) => was[i] !== C.stone && was[i] !== C.ground, 20);
  const toClearing = stepsTo((i) => was[i] === C.stone && inStone[i] >= 7 && xOf(i) >= 1040, 8);
  const road = new Uint8Array(SIZE);
  for (let i = 0; i < END; i++) if (own[i] && was[i] === C.stone && (toClearing[i] >= 9 || inBox(i, WIDE_PATH))) road[i] = 1;
  for (const tiles of patches((i) => road[i] === 1)) {
    if (tiles.length < 90 && !tiles.some((i) => beside(i).some((j) => was[j] === C.ground || was[j] === C.pier))) for (const i of tiles) road[i] = 0;
  }

  const toOwn = stepsTo((i) => own[i] === 1, 36);
  const bigRock = new Uint8Array(SIZE);
  for (const tiles of patches((i) => was[i] === C.rock)) if (tiles.length > 150) for (const i of tiles) bigRock[i] = 1;
  const toPlace = stepsTo((i) => place[i] === 1, 14);
  /** The tiles this script lays out: Frostpeak with an edge around it. */
  const mine = new Uint8Array(SIZE);
  for (let i = 0; i < END; i++) {
    const [x, y, c] = [xOf(i), yOf(i), was[i]];
    if (x < 900 || place[i] || road[i]) continue;
    const snowy = [C.snowMt, C.snowGr, C.snow].includes(c);
    if (own[i]) mine[i] = snowy || green.has(c) || c === HEATH || c === C.stone || (c === C.rock && toPlace[i] > 12) ? 1 : 0;
    else if (snowy && toOwn[i] < 32) mine[i] = 1;
    else if (toOwn[i] < 11 + soft(x, y, 23, 9) * 8) mine[i] = (green.has(c) && (y < 330 || (y < 420 && x > 1480 && x < 1560))) || (c === C.rock && bigRock[i]) ? 1 : 0;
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

  const isPoint = new Uint8Array(SIZE);
  for (const i of points) isPoint[i] = 1;
  const toPoint = stepsTo((i) => isPoint[i] === 1, 14);
  const toRoad = stepsTo((i) => road[i] === 1 || was[i] === C.ground || was[i] === C.pier, 14);
  const toOutside = stepsTo((i) => !own[i], 40);
  const softLand = new Set([...green, C.stone, C.forest, HEATH, SHINGLE, PINE]);
  const toNeighbour = stepsTo((i) => !mine[i] && !road[i] && !place[i] && !own[i] && softLand.has(was[i]), 40);
  const toSpring = stepsTo((i) => place[i] === 1 && was[i] === C.grass, 20);

  // 1. What lies where.
  const inOne = (list, x, y, s) => list.some((p, k) => inPatch(x, y, p, s + k * 3, 0.55, 20));
  paint((_, i) => {
    const [x, y] = [xOf(i), yOf(i)];
    const [n, m] = [soft(x, y, 17, 41), soft(x, y, 44, 45)];
    const shut = blocks.has(was[i]);
    // What closed the snow off from its neighbours, goes on doing so; and what was open there stays open.
    if (!own[i] && shut) return was[i] === C.snowMt || toOwn[i] < 6 + n * 4 + m * 6 ? C.snowMt : C.rock;
    if (shut && toOutside[i] < Math.max(6, 9 + n * 5 + m * 7)) return C.snowMt;
    const wayOut = toOutside[i] < 24 && !shut;
    const mayBlock = !wayOut && toPoint[i] > 7 + soft(x, y, 7, 81) * 9 && toRoad[i] > 5 + n * 2 && toPlace[i] > 5;
    const cold = toNeighbour[i] > 15 + n * 5 + m * 10 && toSpring[i] > 13 + n * 4;
    if (mayBlock && cold && inOne(ICEFALL_AT, x, y, 700)) return ICEFALL;
    if (mayBlock && inOne(MOUNTAINS_AT, x, y, 300)) return C.snowMt;
    if (mayBlock && inOne(PINES_AT, x, y, 360)) return SNOW_PINE;
    if (!cold || inOne(TUNDRA_AT, x, y, 480)) return TUNDRA;
    if (toRoad[i] > 6 && toPoint[i] > 4 && inOne(DRIFTS_AT, x, y, 540)) return C.snow;
    return C.snowGr;
  });

  // 2. Smooth edges, strips between what may not touch, and scraps that join what lies around them.
  const smooth = () =>
    paint((_, i) => {
      const count = new Map();
      for (let b = -1; b < 2; b++) for (let a = -1; a < 2; a++) if (mine[i + b * W + a]) count.set(g[i + b * W + a], (count.get(g[i + b * W + a]) ?? 0) + 1);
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
        const most = [...around].sort((a, b) => b[1] - a[1])[0];
        if (!most) continue;
        for (const i of tiles) if (mine[i]) g[i] = most[0];
        changed = true;
      }
      if (!changed) return;
    }
  };
  const addStrips = () => {
    const natural = (i) => !place[i] && !road[i];
    const toTundra = stepsTo((i) => natural(i) && g[i] === TUNDRA, 8);
    paint((c, i, n) => (c === C.snow && toTundra[i] < 4 + n * 1.5 ? C.snowGr : undefined));
    const toIce = stepsTo((i) => natural(i) && [C.ice, C.snow, ICEFALL].includes(g[i]), 8);
    paint((c, i, n) => (c === TUNDRA && toIce[i] < 4 + n * 1.5 ? C.snowGr : undefined));
    const toLand = stepsTo((i) => natural(i) && ([C.stone, C.dark, C.grass, C.light, HEATH, SHINGLE].includes(g[i]) || (g[i] === C.rock && !own[i] && bigRock[i])), 8);
    paint((c, i, n) => ((c === C.snowGr || c === C.snow) && toLand[i] < 4 + n * 1.5 ? TUNDRA : undefined));
  };
  for (let round = 0; round < 3; round++) smooth();
  joinScraps(220);
  for (let round = 0; round < 2; round++) addStrips(), joinScraps(160);

  // 3. A valley to every creature that is closed in: a winding one, that goes around the thickest parts.
  const openValleys = () => {
    for (let round = 0; round < 40; round++) {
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
      for (let i = end; i >= 0; i = from.get(i)) {
        const wide = 3.6 + soft(xOf(i), yOf(i), 13, 78) * 2.6;
        for (let b = -6; b <= 6; b++) for (let a = -6; a <= 6; a++) if (Math.hypot(a, b) <= wide && mine[i + b * W + a] && hard.has(g[i + b * W + a])) g[i + b * W + a] = C.snowGr;
      }
    }
  };
  openValleys();
  addStrips();
  joinScraps(130);
  openValleys();
  addStrips();

  // 4. No snow next to grass or a wood, also not outside Frostpeak: tundra between them, then dark grass.
  const inSpring = (i) => Math.hypot((xOf(i) - SPRING[0]) / (SPRING[2] + 16), (yOf(i) - SPRING[1]) / (SPRING[3] + 16)) < 1;
  const toSpringGrass = stepsTo((i) => inSpring(i) && g[i] === C.grass, 8);
  const toWood = stepsTo((i) => g[i] === C.forest || g[i] === PINE, 8);
  for (let i = 0; i < END; i++) {
    if (xOf(i) <= WEST) continue;
    const n = soft(xOf(i), yOf(i), 11, 63);
    if (inSpring(i) && white.has(g[i]) && (place[i] || toSpringGrass[i] < 4 + n * 2)) g[i] = TUNDRA;
    else if (!own[i] && !mine[i] && white.has(g[i]) && g[i] !== C.ice) g[i] = g[i] === C.snowMt ? C.rock : TUNDRA;
    else if (g[i] === C.snowMt && toWood[i] < 5 + n * 2) g[i] = C.rock;
    else if ([C.snow, C.snowGr].includes(g[i]) && toWood[i] < 5 + n * 2) g[i] = TUNDRA;
  }
  const toWhite = stepsTo((i) => white.has(g[i]) || g[i] === SNOW_PINE || g[i] === ICEFALL, 8);
  for (let i = 0; i < END; i++) if (xOf(i) > WEST && green.has(g[i]) && toWhite[i] < 4 + soft(xOf(i), yOf(i), 11, 63) * 2) g[i] = TUNDRA;
  const toTundra = stepsTo((i) => g[i] === TUNDRA, 8);
  for (let i = 0; i < END; i++) if (xOf(i) > WEST && !inSpring(i) && (g[i] === C.grass || g[i] === C.light) && toTundra[i] < 4) g[i] = C.dark;

  const after = reach();
  for (const i of points) if (before[i] && !after[i]) throw new Error(`the special point at ${xOf(i)}, ${yOf(i)} is closed off`);
  const count = (color) => g.reduce((n, c) => n + (c === color ? 1 : 0), 0);
  console.log("frost: tundra", count(TUNDRA), "snowy pines", count(SNOW_PINE), "icefall", count(ICEFALL), "snowy ground", count(C.snowGr), "drifts", count(C.snow));
  for (let i = 0; i < SIZE; i++) if (!isPoint[i]) map[i] = g[i];
  return g;
}

module.exports = { addFrost };
