/*
 * Lays out the land of the Fire Lands and the Lava Lands (see Fire Lands and Lava Lands in docs/DESIGN.md), after plainTerrain.cjs. The
 * rivers of lava, the volcanoes, the edge of rock around it, the roads, the places and the creatures stay as they are; the land
 * between them is laid out anew:
 * - in the Fire Lands the Cinder Flats, the Sulfur Fields, the Cinder Basin, the Pillars (basalt columns), the Ember Vale (hot
 *   floor) and the Ashfall; in the Lava Lands the Black Glass (obsidian) and the Burning Heart (super hot floor);
 * - a crust along all lava, and ash where the fire touches the land of the neighbours;
 * - ranges of dead volcanoes between them, with valleys to every creature;
 * - the nest of the Dragon, a crater in the middle of the Fire Lands. The Dragon comes from Frostpeak, where townMarkers.cjs puts it.
 */
const { zoneAt } = require("../src/zones.ts");
const { soft, inPatch, stepsOver, reachOf, withoutPoints } = require("./landTools.cjs");

const [BIRCH, CHARRED, ASH, STEPPE] = [0x7d7a3a, 0x1a1614, 0x8e8882, 0xc9ac74];
const [BASALT, CINDER, SULFUR, CRUST, OBSIDIAN] = [0x6f6d75, 0x574b47, 0xc4b13c, 0x2b2b36, 0x4b3f78];
/** The other kinds of land that the scripts before this one make. */
const OTHERS = [
  0x1c4a3f, 0x2d3b12, 0x6b7430, 0x2f7d52, 0xd9b85c, 0xa39c92, 0xf4f0e4, 0x96628f, 0x3a2d22, 0x85745e, 0x8b8f5a, 0xe2ba50, 0x35483f, 0xa3a03c, 0x7ea24a,
  0x5e6a2a, 0xb3a14e, 0x8fb04a,
];
const OTHER_BLOCKS = [0x1c4a3f, 0x2d3b12, 0xf4f0e4, 0x35483f, 0x5e6a2a];

/** The big areas: [middle x, y, half width, half height] of rough patches (tiles). */
const MOUNTAINS_AT = [
  [640, 250, 30, 50], [560, 300, 50, 22], [450, 330, 34, 44], [380, 440, 26, 50], [90, 20, 70, 16], [150, 215, 70, 20],
  [690, 480, 40, 50], [640, 180, 24, 40], [480, 60, 60, 26], [300, 250, 40, 24], [330, 560, 34, 24], [270, 22, 110, 26],
  [30, 70, 34, 60], [250, 190, 60, 24], [110, 205, 60, 18], [330, 120, 50, 24], [470, 170, 70, 40], [400, 95, 50, 60],
  [560, 150, 40, 60], [610, 20, 60, 24], [720, 60, 60, 40], [235, 350, 40, 16], [600, 290, 60, 22], [660, 470, 50, 60],
  [590, 420, 50, 40], [430, 560, 16, 60], [250, 520, 30, 40], [345, 640, 40, 30], [730, 400, 40, 40], [730, 680, 24, 40],
  [640, 690, 20, 40],
];
const BASALT_AT = [[495, 375, 56, 40], [225, 285, 36, 30], [395, 470, 34, 50], [120, 150, 30, 20], [700, 320, 44, 34], [640, 520, 24, 44]];
const CINDER_AT = [[150, 120, 130, 56], [70, 150, 70, 60], [310, 610, 100, 80], [370, 530, 60, 60]];
const SULFUR_AT = [[280, 395, 80, 80], [230, 350, 60, 40]];
const OBSIDIAN_AT = [[375, 205, 75, 50], [540, 235, 80, 50], [450, 260, 60, 30], [640, 130, 46, 60]];
const BURNING_AT = [
  [335, 85, 44, 60], [625, 170, 40, 60], [500, 175, 40, 30], [430, 130, 30, 40], [640, 60, 60, 34], [590, 250, 40, 20],
  [410, 70, 50, 50], [440, 220, 24, 40], [450, 45, 120, 50], [590, 90, 70, 60], [330, 75, 30, 30],
];
const ASH_AT = [[695, 640, 80, 110], [650, 560, 50, 40]];
/** The special places keep their floor: [middle x, y, half width, half height]. The geyser field lies in the sulfur. */
const GEYSERS = [245, 425, 32, 24];
const PLACES = [[165, 300, 33, 26], GEYSERS, [590, 350, 29, 22], [60, 253, 36, 21], [715, 235, 28, 21], [690, 598, 37, 29], [525, 232, 33, 26], [365, 190, 33, 25], [425, 18, 22, 13]];
/** The nest of the Dragon: its middle, and how far its floor reaches (tiles); a wall of dead volcano lies around it. */
const NEST = { x: 360, y: 486, floor: 32, wall: 8 };
/** The pools of lava in the nest: [middle x, y, half width, half height]. */
const NEST_POOLS = [[341, 472, 7, 5], [377, 466, 6, 4], [385, 492, 4, 6], [345, 506, 6, 4], [369, 510, 4, 3]];
/** The color of the special point of the Dragon (see map.ts). */
const DRAGON = 0xc1121f;
/** All of it lies in this corner of the map (tiles). */
const [EAST, SOUTH] = [880, 800];
/** Pools of lava smaller than this, that are no crater, go (tiles); so do loose rocks smaller than ROCKS in the mountains. */
const POOL = 260;
const ROCKS = 60;

/** Lays out the land in `g`, and returns it once more without the special points. */
function addFire({ g: map, W, H, C }) {
  const SIZE = W * H;
  const DEAD = C.ash; // the inactive volcano
  const dragon = NEST.y * W + NEST.x + 6;
  const old = map.indexOf(DRAGON);
  if (old < 0 || map.indexOf(DRAGON, old + 1) >= 0) throw new Error("there has to be one Dragon");
  map[old] = map[old + 1];
  map[dragon] = DRAGON;
  const { g, points } = withoutPoints(map, new Set([...Object.values(C), BIRCH, CHARRED, ASH, STEPPE, BASALT, CINDER, SULFUR, CRUST, OBSIDIAN, ...OTHERS]), W);
  const was = g.slice();
  const blocks = new Set([C.water, C.rock, C.volcano, DEAD, C.lava, C.snowMt, C.forest, C.house, C.wall, C.ship, C.door, BIRCH, CHARRED, BASALT, ...OTHER_BLOCKS]);
  const hard = new Set([DEAD, BASALT]);
  const pale = new Set([C.grass, C.light]);
  const green = new Set([C.grass, C.light, C.dark]);
  const soils = new Set([C.hot, C.superHot, CRUST, CINDER, SULFUR, OBSIDIAN, ASH, DEAD, BASALT]);
  const xOf = (i) => i % W;
  const yOf = (i) => Math.floor(i / W);
  const beside = (i) => [i - 1, i + 1, i - W, i + W].filter((j) => j >= 0 && j < SIZE);
  const stepsTo = (test, most) => stepsOver(W, H, test, most);
  const toKind = (...kinds) => stepsTo((i) => kinds.includes(g[i]), 8);
  const reach = () => reachOf(g, blocks, W, H);
  const LAST = SOUTH * W;
  /** The patches of tiles for which the test holds; `same` says if two neighbours belong together. */
  const patches = (test, same = () => true) => {
    const seen = new Uint8Array(SIZE);
    const found = [];
    for (let start = 0; start < LAST; start++) {
      if (seen[start] || xOf(start) >= EAST || !test(start)) continue;
      const tiles = [start];
      seen[start] = 1;
      for (let k = 0; k < tiles.length; k++) for (const j of beside(tiles[k])) if (!seen[j] && test(j) && same(j, start)) (seen[j] = 1), tiles.push(j);
      found.push(tiles);
    }
    return found;
  };

  const LAVA_LANDS = 2; // 1: the Fire Lands
  const zone = new Uint8Array(SIZE);
  for (let i = 0; i < LAST; i++) if (xOf(i) < EAST + 20) zone[i] = 1 + ["Fire Lands", "Lava Lands"].indexOf(zoneAt("town", xOf(i) * 10 + 5, yOf(i) * 10 + 5)?.name);
  const inPlace = (i) => PLACES.some(([a, b, u, v]) => Math.hypot((xOf(i) - a) / u, (yOf(i) - b) / v) < 0.84 + soft(xOf(i), yOf(i), 19, 5) * 0.42);
  const place = Uint8Array.from({ length: SIZE }, (_, i) => (i < LAST && xOf(i) < EAST + 20 && inPlace(i) ? 1 : 0));
  const before = reach();

  const loose = new Uint8Array(SIZE);
  for (const tiles of patches((i) => was[i] === C.lava && !place[i])) {
    if (tiles.length < POOL && !tiles.some((i) => beside(i).some((j) => was[j] === C.volcano))) for (const i of tiles) loose[i] = 1;
  }
  for (const tiles of patches((i) => was[i] === C.rock && !place[i])) {
    const around = tiles.length < ROCKS ? tiles.flatMap(beside).map((j) => was[j]) : [];
    if (around.includes(DEAD) && !around.includes(C.hot) && !around.includes(C.superHot)) for (const i of tiles) loose[i] = 1; // the rocks of a lair stay
  }
  const toFire = stepsTo((i) => zone[i] > 0, 30);
  /** The tiles this script lays out: the two zones with an edge around them. */
  const mine = new Uint8Array(SIZE);
  for (let i = 0; i < LAST; i++) {
    if (xOf(i) > EAST || place[i] || toFire[i] > 14) continue;
    if ([DEAD, C.hot, C.superHot].includes(was[i]) || loose[i] || (zone[i] && (green.has(was[i]) || was[i] === C.stone))) mine[i] = 1;
  }
  /** Gives every tile the color that the function returns (nothing: it stays). It gets the color, the tile and some noise. */
  const paint = (colorOf) => {
    const change = [];
    for (let i = 0; i < LAST; i++) {
      if (!mine[i]) continue;
      const color = colorOf(g[i], i, soft(xOf(i), yOf(i), 11, 63));
      if (color !== undefined) change.push([i, color]);
    }
    for (const [i, color] of change) g[i] = color;
  };

  const isPoint = new Uint8Array(SIZE);
  for (const i of points) isPoint[i] = 1;
  const toLava = stepsTo((i) => was[i] === C.lava && !loose[i] && !place[i] && beside(i).some((j) => was[j] !== C.volcano && was[j] !== C.lava), 20);
  const toVolcano = stepsTo((i) => was[i] === C.volcano, 30);
  const great = new Uint8Array(SIZE);
  for (const tiles of patches((i) => was[i] === C.volcano || (was[i] === C.lava && !loose[i] && beside(i).some((j) => was[j] === C.volcano)))) if (tiles.length > 1500) for (const i of tiles) great[i] = 1;
  const toGreat = stepsTo((i) => great[i] === 1, 40);
  const toPoint = stepsTo((i) => isPoint[i] === 1, 14);
  const toRoad = stepsTo((i) => was[i] === C.ground, 14);
  const toRock = stepsTo((i) => was[i] === C.rock && !loose[i] && !place[i], 40);
  const toPlace = stepsTo((i) => place[i] === 1, 14);
  const toOutside = stepsTo((i) => zone[i] === 0, 30);
  const softLand = new Set([...green, C.forest, BIRCH, CHARRED, ASH, STEPPE]);
  const toNeighbour = stepsTo((i) => !mine[i] && softLand.has(was[i]), 40);

  // 1. What lies where.
  const inOne = (list, x, y, s) => list.some((p, k) => inPatch(x, y, p, s + k * 3, 0.55, 20));
  paint((_, i) => {
    const [x, y] = [xOf(i), yOf(i)];
    const [n, m] = [soft(x, y, 17, 41), soft(x, y, 44, 45)];
    // What closed the fire off from its neighbours, goes on doing so; and what was open there stays open.
    if (toOutside[i] < Math.max(7, 11 + n * 5 + m * 7) && (was[i] === DEAD || was[i] === C.rock)) return DEAD;
    if (toLava[i] < 4 + n * 2.5 + (zone[i] === LAVA_LANDS ? 4 + m * 5 : 0)) return CRUST;
    const wayOut = toOutside[i] < 26 && !blocks.has(was[i]);
    const mayBlock = !wayOut && toPoint[i] > 7 && toRoad[i] > 5 && toPlace[i] > 5;
    if (toNeighbour[i] < 9 + n * 4 + m * 5) return ASH;
    const slope = toRock[i] < 9 + n * 5 + m * 14 || (toVolcano[i] < 4 + n * 3 && !great[i] && toGreat[i] > 8);
    if (mayBlock && (slope || inOne(MOUNTAINS_AT, x, y, 300))) return DEAD;
    if (mayBlock && inOne(BASALT_AT, x, y, 360)) return BASALT;
    if (inOne(ASH_AT, x, y, 420)) return ASH;
    if (inOne(CINDER_AT, x, y, 480)) return CINDER;
    if (inOne(SULFUR_AT, x, y, 540)) return SULFUR;
    if (zone[i] === LAVA_LANDS || toGreat[i] < 25) {
      if (inOne(OBSIDIAN_AT, x, y, 600)) return OBSIDIAN;
      if (inOne(BURNING_AT, x, y, 660) || toGreat[i] < 4 + n * 4) return C.superHot;
    }
    return C.hot;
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
        if (tiles.length >= least * (c === CRUST ? 0.4 : 1) || !tiles.some((i) => mine[i])) continue;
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
    const toBurning = toKind(C.superHot);
    paint((c, i, n) => ([CINDER, SULFUR, ASH].includes(c) && toBurning[i] < 4 + n * 1.5 ? C.hot : undefined));
    const toGreen = toKind(...green, C.forest);
    paint((c, i, n) => (toGreen[i] < 5 + n * 2 && !hard.has(c) ? ASH : undefined));
    const [toSulfur, toGlass] = [toKind(SULFUR), toKind(OBSIDIAN)];
    paint((c, i, n) => (([CINDER, ASH].includes(c) && toSulfur[i] < 3 + n) || ([CINDER, SULFUR, ASH].includes(c) && toGlass[i] < 3 + n) ? C.hot : undefined));
    const toFlow = stepsTo((i) => g[i] === C.lava && !place[i] && !beside(i).every((j) => g[j] === C.lava || g[j] === C.volcano), 4);
    paint((c, i) => (toFlow[i] < 3 && c !== C.lava && !hard.has(c) ? CRUST : undefined));
  };
  for (let round = 0; round < 3; round++) smooth();
  joinScraps(200);
  for (let round = 0; round < 2; round++) addStrips(), joinScraps(160);

  // 3. The nest of the Dragon.
  for (let i = 0; i < LAST; i++) {
    const [x, y] = [xOf(i), yOf(i)];
    const far = Math.hypot(x - NEST.x, y - NEST.y) + soft(x, y, 26, 91) * 10 + soft(x, y, 9, 92) * 4;
    if (far >= NEST.floor + NEST.wall || [C.ground, C.volcano].includes(g[i])) continue;
    mine[i] = 1;
    g[i] = far >= NEST.floor ? DEAD : NEST_POOLS.some((p, k) => inPatch(x, y, p, 95 + k * 3, 0.4, 6)) ? C.lava : C.hot;
  }
  before[dragon] = 1;

  // 4. A valley to every creature that is closed in: a winding one, that goes around the thickest parts.
  for (let round = 0; round < 60; round++) {
    const now = reach();
    const lost = points.find((i) => before[i] && !now[i] && toFire[i] < 14 && yOf(i) < SOUTH);
    if (lost === undefined) break;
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
      for (let b = -6; b <= 6; b++) for (let a = -6; a <= 6; a++) if (Math.hypot(a, b) <= wide && mine[i + b * W + a] && hard.has(g[i + b * W + a])) g[i + b * W + a] = C.hot;
    }
  }
  addStrips();
  joinScraps(130);

  // 5. The geysers lie in the sulfur; and the green land of the neighbours starts with ash and dark grass.
  for (let i = 0; i < LAST; i++) if (place[i] && g[i] === C.hot && Math.hypot(xOf(i) - GEYSERS[0], yOf(i) - GEYSERS[1]) < 40) g[i] = SULFUR;
  const toHeat = toKind(C.hot, C.superHot, DEAD, C.lava, CINDER, CRUST);
  for (let i = 0; i < LAST; i++) if (xOf(i) < EAST && !isPoint[i] && (green.has(g[i]) || g[i] === C.forest) && toFire[i] < 18 && toHeat[i] < 3) g[i] = ASH;
  const toAsh = toKind(ASH);
  for (let i = 0; i < LAST; i++) if (xOf(i) < EAST && pale.has(g[i]) && toAsh[i] < 3 && toFire[i] < 24) g[i] = C.dark;

  const after = reach();
  for (const i of points) if (before[i] && !after[i]) throw new Error(`the special point at ${xOf(i)}, ${yOf(i)} is closed off`);
  const count = (color) => g.reduce((n, c) => n + (c === color ? 1 : 0), 0);
  console.log("fire: cinders", count(CINDER), "sulfur", count(SULFUR), "basalt", count(BASALT), "crust", count(CRUST), "obsidian", count(OBSIDIAN), "super hot", count(C.superHot));
  for (let i = 0; i < SIZE; i++) if (!isPoint[i]) map[i] = g[i];
  return g;
}

module.exports = { addFire };
