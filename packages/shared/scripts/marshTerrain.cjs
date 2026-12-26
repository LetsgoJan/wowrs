/*
 * Lays out the land of the Delta Marsh (see The Delta Marsh in docs/DESIGN.md), after eldergroveTerrain.cjs. The sea, the arms of the
 * river, the places, the walkways, the beaches and the creatures stay as they are; the land between them is laid out anew:
 * - mudflats and then salt marsh along the sea, and reeds along the river;
 * - a few big pools of duckweed, bogs and swamp woods in the dark grass, instead of many small ponds;
 * - moss and forest of Eldergrove run on over the border of the zone;
 * - one footbridge in the south, so that there is a way from the west to the east.
 */
const { zoneAt } = require("../src/zones.ts");
const { soft, inPatch, stepsOver, reachOf, withoutPoints } = require("./landTools.cjs");

const [BIRCH, PINE, ANCIENT, CHARRED] = [0x7d7a3a, 0x1c4a3f, 0x2d3b12, 0x1a1614];
const [MOSS, FERN, ASH] = [0x6b7430, 0x2f7d52, 0x8e8882];
const [BOG, MUD, SALT_MARSH, CHALK] = [0x3a2d22, 0x85745e, 0x8b8f5a, 0xf4f0e4];
const [SWAMP, REED, DUCKWEED] = [0x35483f, 0xa3a03c, 0x7ea24a];

/** The big areas: [middle x, y, half width, half height] of rough patches (tiles). */
const SWAMP_AT = [
  [1000, 1165, 44, 36], [925, 1168, 34, 22], [1075, 1108, 34, 38], [1140, 1160, 34, 24], [1030, 1040, 12, 26], [860, 1165, 20, 14],
  [955, 1115, 18, 12], [1090, 1170, 16, 16], [870, 1190, 24, 18], [1190, 1080, 30, 16], [985, 1050, 24, 10], [925, 1070, 24, 10],
];
const BOG_AT = [[1078, 1128, 30, 16], [1008, 1140, 16, 18], [895, 1185, 18, 12], [1125, 1125, 14, 18]];
const REED_AT = [
  [820, 1140, 46, 26], [1040, 1055, 14, 40], [960, 1090, 20, 18], [1120, 1165, 24, 14], [1215, 1125, 20, 34], [935, 1040, 38, 12],
  [1140, 1070, 40, 14], [1060, 1165, 16, 24], [970, 1185, 22, 16], [860, 1115, 40, 8],
];
const DUCKWEED_AT = [
  [1024, 1080, 13, 24], [1092, 1064, 26, 8], [1135, 1100, 18, 20], [963, 1132, 12, 18], [1076, 1137, 20, 9], [995, 1172, 20, 13],
  [1175, 1178, 16, 15], [850, 1106, 26, 9], [1010, 1116, 16, 9], [1222, 1105, 11, 18],
];
const MOSS_AT = [[905, 1030, 52, 18], [955, 1006, 46, 20], [1090, 1008, 30, 14], [825, 1100, 30, 12], [1125, 1030, 26, 20], [1205, 1072, 18, 10]];
/** Places that keep their tiles: [middle x, y, radius]. */
const PLACES = [[985, 1085, 31], [905, 1145, 24], [1165, 1120, 27], [1075, 1195, 29]];
/** The footbridge in the south, over the arm east of Kraken's Deep: from bank to bank. */
const BRIDGE = [[1129, 1197], [1151, 1194]];
/** The way past Kraken's Deep to that bridge, through the swamp wood: outside the range in which the Kraken attacks. */
const TRAIL = [[1060, 1172], [1070, 1164], [1080, 1161], [1090, 1163], [1098, 1170]];
/** Here the shallow water west of Kraken's Deep is wider, for the same way. */
const SHALLOWS = [[1050, 1197], [1052, 1185], [1061, 1172]];
/** A patch of land smaller than this is a scrap (tiles). */
const SCRAP = 160;

/** Distance from a point to a line of points. */
const toLine = (x, y, line) => {
  let best = Infinity;
  for (let k = 1; k < line.length; k++) {
    const [[ax, ay], [bx, by]] = [line[k - 1], line[k]];
    const t = Math.max(0, Math.min(1, ((x - ax) * (bx - ax) + (y - ay) * (by - ay)) / ((bx - ax) ** 2 + (by - ay) ** 2)));
    best = Math.min(best, Math.hypot(x - ax - t * (bx - ax), y - ay - t * (by - ay)));
  }
  return best;
};

/** Lays out the land in `g`, and returns it once more without the special points. */
function addMarsh({ g: map, W, H, C }) {
  const SIZE = W * H;
  const terrains = new Set([...Object.values(C), BIRCH, PINE, ANCIENT, CHARRED, MOSS, FERN, ASH, BOG, MUD, SALT_MARSH, CHALK, 0xd9b85c, 0xa39c92, 0x96628f, 0xe2ba50]);
  const { g, points } = withoutPoints(map, terrains, W);
  const was = g.slice();
  const woods = new Set([C.forest, BIRCH, PINE, ANCIENT, CHARRED, SWAMP]);
  const blocks = new Set([C.water, C.rock, C.volcano, C.ash, C.lava, C.snowMt, CHALK, C.house, C.wall, C.ship, C.door, ...woods]);
  const nature = new Set([C.dark, C.grass, C.light, C.forest, C.shallow, C.water, MOSS, FERN, ANCIENT, PINE]);
  const own = new Set([...nature, REED, DUCKWEED, SWAMP, BOG, MUD, SALT_MARSH]);
  const xOf = (i) => i % W;
  const yOf = (i) => Math.floor(i / W);
  const inBox = (i) => xOf(i) > 730 && xOf(i) < 1270 && yOf(i) > 970;
  const beside = (i) => [i - 1, i + 1, i - W, i + W].filter((j) => j >= 0 && j < SIZE);
  const stepsTo = (test, most) => stepsOver(W, H, test, most);
  const reach = () => reachOf(g, blocks, W, H);
  /** The patches of tiles in the box for which the test holds; `same` says if two neighbours belong together. */
  const patches = (test, same = () => true) => {
    const seen = new Uint8Array(SIZE);
    const found = [];
    for (let start = 970 * W; start < SIZE; start++) {
      if (seen[start] || !inBox(start) || !test(start)) continue;
      const tiles = [start];
      seen[start] = 1;
      for (let k = 0; k < tiles.length; k++) for (const j of beside(tiles[k])) if (!seen[j] && inBox(j) && test(j) && same(j, start)) (seen[j] = 1), tiles.push(j);
      found.push(tiles);
    }
    return found;
  };

  const zone = new Uint8Array(SIZE);
  for (let i = 970 * W; i < SIZE; i++) if (inBox(i)) zone[i] = 1 + ["Eldergrove", "Delta Marsh"].indexOf(zoneAt("town", xOf(i) * 10 + 5, yOf(i) * 10 + 5)?.name);
  const [ELDERGROVE, MARSH] = [1, 2];
  const inPlace = (i) => PLACES.some(([a, b, r]) => Math.hypot(xOf(i) - a, yOf(i) - b) < r - 2 + soft(xOf(i), yOf(i), 12, 5) * 4);
  const before = reach();

  // The sea and the arms of the river stay; a small bay or a loose pond becomes land or a pool.
  const toBank = stepsTo((i) => was[i] !== C.water, 14);
  const inMiddle = (least, size, top) => {
    const middle = new Uint8Array(SIZE);
    for (const tiles of patches((i) => toBank[i] > least)) if (tiles.length > size) for (const i of tiles) if (yOf(i) > top) middle[i] = 1;
    return middle;
  };
  const middle = inMiddle(3, 170, 0);
  const deep = inMiddle(13, 300, 1150);
  const [toMiddle, toDeep] = [stepsTo((i) => middle[i] === 1, 6), stepsTo((i) => deep[i] === 1, 16)];
  const isRiver = (i) => was[i] === C.water && toMiddle[i] <= 4;

  const toZone = stepsTo((i) => zone[i] === MARSH, 24);
  const toEldergrove = stepsTo((i) => zone[i] === ELDERGROVE, 40);
  const mine = new Uint8Array(SIZE);
  for (let i = 970 * W; i < SIZE; i++) {
    const [x, y] = [xOf(i), yOf(i)];
    if (!inBox(i) || isRiver(i) || inPlace(i) || !nature.has(g[i]) || (x > 1218 && y > 1212)) continue; // not the islet in the corner
    if (zone[i] === MARSH || (toZone[i] < 7 + soft(x, y, 26, 9) * 12 && !(y > 1165 && x > 1230))) mine[i] = 1;
  }
  const toRiver = stepsTo(isRiver, 60);
  const toSea = stepsTo((i) => was[i] === C.water && toDeep[i] <= 14 && yOf(i) > 1140, 60);
  const toRoad = stepsTo((i) => was[i] === C.ground || was[i] === C.pier, 12);
  const toSand = stepsTo((i) => was[i] === C.sand && zone[i] === MARSH, 20);
  const isPoint = new Uint8Array(SIZE);
  for (const i of points) isPoint[i] = 1;
  const toPoint = stepsTo((i) => isPoint[i] === 1, 12);

  // 1. What lies where.
  const inOne = (list, x, y, s, rough = 0.5, bend = 16) => list.some((p, k) => inPatch(x, y, p, s + k * 3, rough, bend));
  const landAt = (i) => {
    const [x, y] = [xOf(i), yOf(i)];
    const [n, m] = [soft(x, y, 17, 41), soft(x, y, 34, 45)];
    if (toRiver[i] <= Math.max(2, 2.4 + n * 2.4)) return C.shallow;
    if (toSea[i] < 14 + m * 16) return MUD;
    if (toSea[i] < 27 + m * 20) return SALT_MARSH;
    const sand = toSand[i] + n * 3 + m * 9;
    if (sand < 4 || toSand[i] < 2) return MUD;
    if (sand < 10 || toSand[i] < 5) return SALT_MARSH;
    if (toRiver[i] > 6 && inOne(DUCKWEED_AT, x, y, 700, 0.95, 15)) return DUCKWEED;
    if (toRiver[i] > 9 + n * 4 && toRoad[i] > 6 && inOne(BOG_AT, x, y, 600)) return BOG;
    if (toRiver[i] > 8 + n * 5 && toRoad[i] > 5 && toPoint[i] > 4 && toEldergrove[i] > 9 && inOne(SWAMP_AT, x, y, 500)) return SWAMP;
    if (toRiver[i] < 4 + m * 13 || (toRiver[i] < 19 + n * 8 && inOne(REED_AT, x, y, 650))) return REED;
    // Along Eldergrove its moss and its forest run on.
    if (toEldergrove[i] < 20 + m * 18) {
      if (inOne(MOSS_AT, x, y, 800) || (toZone[i] > 0 && was[i] === MOSS)) return MOSS;
      if (zone[i] !== MARSH && was[i] === FERN) return FERN;
      const wasOpen = before[i] && was[i] !== C.shallow;
      if (!wasOpen && toPoint[i] > 4 && toRoad[i] > 4 && toRiver[i] > 8 + n * 4) return C.forest;
    }
    return was[i] === C.forest && toEldergrove[i] < 24 && toRiver[i] > 7 ? C.forest : C.dark;
  };
  for (let i = 0; i < SIZE; i++) if (mine[i] && (zone[i] === MARSH || ![ANCIENT, PINE].includes(was[i]))) g[i] = landAt(i);

  // 2. Strips of dark grass between what may not touch.
  for (let round = 0; round < 2; round++) {
    const toCoast = stepsTo((i) => [MUD, SALT_MARSH, C.sand].includes(g[i]), 6);
    const toSoft = stepsTo((i) => g[i] === MOSS || g[i] === FERN, 6);
    const toForest = stepsTo((i) => [C.forest, ANCIENT, PINE].includes(g[i]), 6);
    for (let i = 0; i < SIZE; i++) {
      if (!mine[i]) continue;
      const strip = 4 + soft(xOf(i), yOf(i), 11, 63) * 2;
      const c = g[i];
      const tooClose =
        ((woods.has(c) || c === BOG || c === MOSS) && toCoast[i] < strip) ||
        ((c === BOG || c === SWAMP) && toSoft[i] < strip) ||
        (c === SWAMP && toForest[i] < 4) ||
        (c === REED && (toSoft[i] < 4 || toForest[i] < 3));
      if (tooClose) g[i] = C.dark;
    }
  }

  // 3. Smooth edges, and scraps join what lies around them.
  for (let round = 0; round < 2; round++) {
    const old = g.slice();
    for (let i = 0; i < SIZE; i++) {
      if (!mine[i]) continue;
      const count = new Map();
      for (let b = -1; b < 2; b++) for (let a = -1; a < 2; a++) if (own.has(old[i + b * W + a]) && old[i + b * W + a] !== C.water) count.set(old[i + b * W + a], (count.get(old[i + b * W + a]) ?? 0) + 1);
      for (const [color, n] of count) if (n >= 6) g[i] = color;
    }
  }
  for (let i = 0; i < SIZE; i++) if (mine[i] && toRiver[i] <= 2) g[i] = C.shallow;
  for (let round = 0; round < 5; round++) {
    const change = [];
    for (const tiles of patches(() => true, (i, start) => g[i] === g[start])) {
      const c = g[tiles[0]];
      if (tiles.length >= SCRAP || !tiles.some((i) => mine[i]) || c === C.water || (c === C.shallow && tiles.some((i) => toRiver[i] <= 2))) continue;
      const around = new Map();
      for (const i of tiles) for (const j of beside(i)) if (g[j] !== c && own.has(g[j]) && g[j] !== C.water && !woods.has(g[j])) around.set(g[j], (around.get(g[j]) ?? 0) + 1);
      const most = [...around].sort((a, b) => b[1] - a[1])[0];
      if (most) change.push([tiles, most[0]]);
    }
    for (const [tiles, color] of change) for (const i of tiles) if (mine[i]) g[i] = color;
  }
  const wet = new Set([MUD, SALT_MARSH, C.sand, C.grass, C.light, C.shallow, C.water]);
  const mayNotTouch = (c, d) =>
    (woods.has(c) && wet.has(d)) || (c === SWAMP && [MOSS, C.forest].includes(d)) || (c === MOSS && [C.grass, C.light].includes(d)) || (c === BOG && [C.grass, MOSS].includes(d));
  for (let round = 0; round < 2; round++) {
    const wrong = [];
    for (let i = 0; i < SIZE; i++) if (mine[i] && beside(i).some((j) => mayNotTouch(g[i], g[j]))) wrong.push(i);
    for (const i of wrong) g[i] = C.dark;
  }

  // 4. The trail and the footbridge in the south.
  for (let y = 1140; y < 1215; y++) {
    for (let x = 1040; x < 1165; x++) {
      const i = y * W + x;
      const besideTrail = x > TRAIL[0][0] - 6 && x < TRAIL[4][0] + 2 && y > 1162 && y < 1182; // no slivers of wood south of it
      if ((g[i] === SWAMP || g[i] === C.forest) && (besideTrail || toLine(x, y, TRAIL) < 4.5 + soft(x, y, 9, 71) * 2)) g[i] = C.dark;
      if (g[i] === C.water && toLine(x, y, SHALLOWS) < 4.5 + soft(x, y, 9, 72) * 2) g[i] = C.shallow;
      if ([C.water, C.shallow, C.sand, MUD, SALT_MARSH, C.dark, REED].includes(g[i]) && toLine(x, y, BRIDGE) < 3.2) g[i] = C.pier;
    }
  }
  // Whoever is closed in by the wood gets a way out: the shortest one.
  for (let round = 0; round < 12; round++) {
    const now = reach();
    const lost = points.find((i) => before[i] && !now[i]);
    if (lost === undefined) break;
    const from = new Map([[lost, -1]]);
    const todo = [lost];
    let end = -1;
    for (let k = 0; k < todo.length && end < 0; k++) {
      if (now[todo[k]]) end = todo[k];
      else for (const j of beside(todo[k])) if (!from.has(j) && (mine[j] || !blocks.has(g[j])) && g[j] !== C.water) from.set(j, todo[k]), todo.push(j);
    }
    for (let i = end; i >= 0; i = from.get(i)) {
      const r = soft(xOf(i), yOf(i), 9, 77) > 0 ? 3 : 2;
      for (let b = -r; b <= r; b++) for (let a = -r; a <= r; a++) if (mine[i + b * W + a] && woods.has(g[i + b * W + a]) && Math.hypot(a, b) < r + 0.6) g[i + b * W + a] = C.dark;
    }
  }

  // Shallow water without deep water next to it is what is left of a pond: it becomes land.
  for (const tiles of patches((i) => g[i] === C.shallow)) {
    const around = tiles.flatMap((i) => [...beside(i), ...beside(i + 1), ...beside(i - 1)]).map((j) => g[j]).filter((c) => c !== C.shallow);
    if (around.includes(C.water)) continue;
    const count = (c) => around.filter((d) => d === c).length;
    const land = [C.dark, ...around.filter((c) => own.has(c) && !woods.has(c))].reduce((a, b) => (count(b) > count(a) ? b : a));
    for (const i of tiles) g[i] = land;
  }

  const after = reach();
  for (const i of points) if (before[i] && !after[i]) throw new Error(`the special point at ${xOf(i)}, ${yOf(i)} is closed off`);
  const count = (color) => g.reduce((n, c) => n + (c === color ? 1 : 0), 0);
  console.log("marsh: swamp", count(SWAMP), "reeds", count(REED), "duckweed", count(DUCKWEED), "bog", count(BOG), "mud", count(MUD), "salt marsh", count(SALT_MARSH));
  for (let i = 0; i < SIZE; i++) if (!isPoint[i]) map[i] = g[i];
  return g;
}

module.exports = { addMarsh };
