/*
 * Lays out the land of the Great Plain (see The Great Plain in docs/DESIGN.md), after marshTerrain.cjs. The roads, the places, the
 * islands, the mountains and the creatures stay as they are; the land between them is laid out anew, in a few vast areas:
 * - the Scorched Steppe in the north, with ash where it touches the fire; the Sea of Grass in the west; the Open Plain in the
 *   middle; the Quiet Green in the east, up to Eldergrove; and the Flower Fields in the south;
 * - ordinary grass between those areas, and a few thorn scrubs and birch woods with dark grass around them;
 * - sand, dunes and light grass along the sea.
 */
const { zoneAt } = require("../src/zones.ts");
const { soft, inPatch, stepsOver, reachOf, withoutPoints } = require("./landTools.cjs");

const [BIRCH, PINE, ANCIENT, CHARRED] = [0x7d7a3a, 0x1c4a3f, 0x2d3b12, 0x1a1614];
const [MOSS, FERN, ASH, DUNE] = [0x6b7430, 0x2f7d52, 0x8e8882, 0xd9b85c];
const [THORN, TALL, STEPPE, FLOWERS] = [0x5e6a2a, 0xb3a14e, 0xc9ac74, 0x8fb04a];
const OTHERS = [0xa39c92, 0xf4f0e4, 0x96628f, 0x3a2d22, 0x85745e, 0x8b8f5a, 0xe2ba50, 0x35483f, 0xa3a03c, 0x7ea24a]; // the coast and the marsh

/** The big areas: [middle x, y, half width, half height] of rough patches (tiles). */
const STEPPE_AT = [[60, 300, 110, 110], [250, 525, 40, 40], [172, 575, 38, 36], [70, 440, 120, 90], [170, 500, 110, 60], [215, 600, 70, 60], [215, 680, 50, 50], [300, 705, 80, 26], [240, 700, 40, 24]];
const TALL_AT = [[50, 680, 130, 110], [110, 760, 120, 80], [60, 860, 120, 80], [140, 930, 70, 40]];
const FLOWERS_AT = [[310, 1060, 80, 62], [285, 985, 60, 36]];
const THORN_AT = [[175, 690, 34, 36], [20, 985, 36, 30], [385, 900, 40, 24], [215, 1000, 44, 20]];
const LIGHT_AT = [[270, 810, 120, 62], [250, 880, 90, 50], [345, 770, 60, 40]];
const DARK_AT = [[510, 840, 130, 70], [430, 870, 60, 40], [540, 770, 80, 30]];
const BIRCH_AT = [[530, 835, 46, 20], [470, 890, 30, 28]];
const BONES = [60, 253, 21];
/** Places and islands that keep their tiles: [middle x, y, radius]. */
const PLACES = [
  [75, 560, 20], [205, 905, 22], [250, 800, 33], [100, 1010, 17], BONES, [160, 1160, 48], [190, 1100, 24], [475, 1070, 38], [500, 1165, 45],
  [455, 655, 30], [420, 1010, 20], [560, 900, 22], [610, 780, 16],
];
/** A patch of land smaller than this is a scrap (tiles); of the scrubs, the woods, the tall grass and the flowers twice as much. */
const SCRAP = 160;
/** A bit of rock or stone smaller than this is loose, and goes. */
const MOUNTAIN = 700;

/** Lays out the land in `g`, and returns it once more without the special points. */
function addPlain({ g: map, W, H, C }) {
  const SIZE = W * H;
  const terrains = new Set([...Object.values(C), BIRCH, PINE, ANCIENT, CHARRED, MOSS, FERN, ASH, DUNE, ...OTHERS]);
  const { g, points } = withoutPoints(map, terrains, W);
  const was = g.slice();
  const woods = new Set([C.forest, BIRCH, PINE, ANCIENT, CHARRED, THORN]);
  const blocks = new Set([C.water, C.rock, C.volcano, C.ash, C.lava, C.snowMt, 0xf4f0e4, 0x35483f, C.house, C.wall, C.ship, C.door, ...woods]);
  const hot = new Set([C.hot, C.superHot, C.lava, C.ash, C.volcano]); // C.ash is a dead volcano
  const land = new Set([C.grass, C.light, C.dark, C.forest, BIRCH]);
  const nature = new Set([...land, ASH, STEPPE, TALL, FLOWERS, THORN, DUNE]);
  const xOf = (i) => i % W;
  const yOf = (i) => Math.floor(i / W);
  const inBox = (i) => xOf(i) <= 700 && yOf(i) >= 215;
  const beside = (i) => [i - 1, i + 1, i - W, i + W].filter((j) => j >= 0 && j < SIZE);
  const stepsTo = (test, most) => stepsOver(W, H, test, most);
  const toKind = (...kinds) => stepsTo((i) => kinds.includes(g[i]), 8);
  const reach = () => reachOf(g, blocks, W, H);
  /** The patches of tiles in the box for which the test holds; `same` says if two neighbours belong together. */
  const patches = (test, same = () => true) => {
    const seen = new Uint8Array(SIZE);
    const found = [];
    for (let start = 215 * W; start < SIZE; start++) {
      if (seen[start] || !inBox(start) || !test(start)) continue;
      const tiles = [start];
      seen[start] = 1;
      for (let k = 0; k < tiles.length; k++) for (const j of beside(tiles[k])) if (!seen[j] && inBox(j) && test(j) && same(j, start)) (seen[j] = 1), tiles.push(j);
      found.push(tiles);
    }
    return found;
  };

  const zone = new Uint8Array(SIZE);
  for (let i = 0; i < SIZE; i++) if (inBox(i)) zone[i] = 1 + ["Eldergrove", "The Great Plain", "Fire Lands"].indexOf(zoneAt("town", xOf(i) * 10 + 5, yOf(i) * 10 + 5)?.name);
  const [ELDERGROVE, PLAIN, FIRE_LANDS] = [1, 2, 3];
  const inPlace = (i) => PLACES.some(([a, b, r]) => Math.hypot(xOf(i) - a, yOf(i) - b) < r + soft(xOf(i), yOf(i), 12, 5) * 3);
  const place = Uint8Array.from({ length: SIZE }, (_, i) => (inBox(i) && inPlace(i) ? 1 : 0));
  const before = reach();

  const stony = new Set([C.rock, C.stone]);
  const loose = new Uint8Array(SIZE);
  const mountain = new Uint8Array(SIZE);
  for (const tiles of patches((i) => stony.has(g[i]))) for (const i of tiles) (tiles.length < MOUNTAIN ? loose : mountain)[i] = 1;
  const toZone = stepsTo((i) => zone[i] === PLAIN, 24);
  /** The tiles this script lays out: the zone with a ragged edge around it. */
  const mine = new Uint8Array(SIZE);
  for (let i = 0; i < SIZE; i++) {
    if (!inBox(i) || place[i] || xOf(i) > 660) continue;
    const isLand = land.has(g[i]) || (loose[i] && zone[i] === PLAIN) || (g[i] === C.stone && zone[i] !== ELDERGROVE);
    const edge = zone[i] === FIRE_LANDS ? 16 : 6 + soft(xOf(i), yOf(i), 26, 9) * 13;
    if (isLand && (zone[i] === PLAIN || toZone[i] < edge)) mine[i] = 1;
  }
  /** Gives every tile the color that the function returns (nothing: it stays). It gets the color, the tile and some noise. */
  const paint = (colorOf) => {
    const change = [];
    for (let i = 0; i < SIZE; i++) {
      if (!mine[i]) continue;
      const color = colorOf(g[i], i, soft(xOf(i), yOf(i), 11, 63));
      if (color !== undefined) change.push([i, color]);
    }
    for (const [i, color] of change) g[i] = color;
  };

  const isPoint = new Uint8Array(SIZE);
  for (const i of points) isPoint[i] = 1;
  const sea = new Uint8Array(SIZE);
  for (const tiles of patches((i) => yOf(i) > 950 && (was[i] === C.water || was[i] === C.shallow))) if (tiles.length > 5000) for (const i of tiles) sea[i] = 1;
  const toFire = stepsTo((i) => hot.has(was[i]) && (place[i] === 1 || beside(i).some((j) => mine[j] || was[j] === C.ground)), 30);
  const toRock = stepsTo((i) => mountain[i] === 1 && was[i] === C.rock, 60);
  const toSea = stepsTo((i) => sea[i] === 1, 60);
  const toSand = stepsTo((i) => was[i] === C.sand && !place[i], 60);
  const toRoad = stepsTo((i) => was[i] === C.ground, 14);
  const toPoint = stepsTo((i) => isPoint[i] === 1, 12);
  const toTrees = stepsTo((i) => zone[i] === ELDERGROVE && woods.has(was[i]), 40);

  // 1. What lies where.
  const inOne = (list, x, y, s) => list.some((p, k) => inPatch(x, y, p, s + k * 3, 0.55, 20));
  const landAt = (c, i) => {
    const [x, y] = [xOf(i), yOf(i)];
    const [n, m] = [soft(x, y, 17, 41), soft(x, y, 44, 45)];
    if (toSea[i] < 3 + n * 2) return C.sand;
    const beach = Math.min(toSea[i] - 4, toSand[i]) + n * 6;
    if (beach < 8 + m * 5) return DUNE;
    if (beach < 16 + m * 6) return C.light;
    if (beach < 21 + m * 6) return C.grass;
    if (toFire[i] < 9 + n * 5 + m * 6) return ASH;
    const mayBlock = toPoint[i] > 5 && toRoad[i] > 5;
    const ridge = Math.min(toRock[i], toFire[i]);
    if (ridge < 20 + m * 30 || (y < 770 && inOne(STEPPE_AT, x, y, 500))) return mayBlock && ridge > 5 && inOne(THORN_AT, x, y, 560) ? THORN : STEPPE;
    if (mayBlock && inOne(THORN_AT, x, y, 560)) return THORN;
    if (mayBlock && inOne(BIRCH_AT, x, y, 620)) return BIRCH;
    if (zone[i] !== PLAIN && (c === C.forest || c === BIRCH)) return c;
    if (inOne(DARK_AT, x, y, 680) || toTrees[i] < 5 + n * 2) return C.dark;
    if (inOne(FLOWERS_AT, x, y, 740)) return FLOWERS;
    if (toRoad[i] > 3 && inOne(TALL_AT, x, y, 800)) return TALL;
    return inOne(LIGHT_AT, x, y, 860) ? C.light : C.grass;
  };
  paint(landAt);

  // 2. Smooth edges, strips between what may not touch, and scraps that join what lies around them.
  const smooth = () =>
    paint((c, i) => {
      const count = new Map();
      for (let b = -1; b < 2; b++) for (let a = -1; a < 2; a++) if (mine[i + b * W + a]) count.set(g[i + b * W + a], (count.get(g[i + b * W + a]) ?? 0) + 1);
      for (const [color, n] of count) if (n >= 6) return color;
    });
  const joinScraps = () => {
    for (let round = 0; round < 5; round++) {
      const change = [];
      for (const tiles of patches((i) => nature.has(g[i]), (i, start) => g[i] === g[start])) {
        const c = g[tiles[0]];
        const least = [THORN, BIRCH, TALL, FLOWERS].includes(c) ? 2 * SCRAP : SCRAP;
        if (tiles.length >= least || !tiles.some((i) => mine[i])) continue;
        const around = new Map();
        for (const i of tiles) for (const j of beside(i)) if (g[j] !== c && nature.has(g[j]) && !woods.has(g[j]) && g[j] !== DUNE) around.set(g[j], (around.get(g[j]) ?? 0) + 1);
        const most = [...around].sort((a, b) => b[1] - a[1])[0];
        if (most) change.push([tiles, most[0]]);
      }
      if (change.length === 0) return;
      for (const [tiles, color] of change) for (const i of tiles) if (mine[i]) g[i] = color;
    }
  };
  const addStrips = () => {
    const toBeach = toKind(C.sand, DUNE, C.shallow);
    paint((c, i) => (woods.has(c) && toBeach[i] < 7 ? C.grass : undefined));
    const toHeat = toKind(ASH, ...hot);
    paint((c, i) => (![ASH, STEPPE].includes(c) && !woods.has(c) && toHeat[i] < 4 ? STEPPE : undefined));
    const toWood = toKind(...woods);
    paint((c, i, n) => (![STEPPE, ASH, DUNE, C.sand].includes(c) && !woods.has(c) && toWood[i] < 3.4 + n * 1.5 ? C.dark : undefined));
    const [toForest, toDry] = [toKind(BIRCH, C.forest), toKind(STEPPE)];
    paint((c, i) => ((c === THORN && toForest[i] < 4) || ([BIRCH, C.forest].includes(c) && toDry[i] < 4) ? C.dark : undefined));
    const toDark = toKind(C.dark);
    paint((c, i, n) => ([C.light, FLOWERS, TALL].includes(c) && toDark[i] < 3.4 + n * 1.6 ? C.grass : undefined));
    const [toSteppe, toTall] = [toKind(STEPPE, ASH), toKind(TALL)];
    paint((c, i, n) => ([C.light, FLOWERS].includes(c) && (toSteppe[i] < 4.5 + n * 2 || toTall[i] < 2.6) ? C.grass : undefined));
  };
  for (let round = 0; round < 3; round++) smooth();
  joinScraps();
  for (let round = 0; round < 2; round++) addStrips(), joinScraps();
  // A hole in a scrub or a wood closes, unless a creature lives in it.
  for (const tiles of patches((i) => mine[i] === 1 && !woods.has(g[i]))) {
    if (tiles.length > 60 || tiles.some((i) => toPoint[i] < 2)) continue;
    const around = tiles.flatMap(beside).filter((j) => !tiles.includes(j)).map((j) => g[j]);
    if (around.every((c) => c === around[0]) && woods.has(around[0])) for (const i of tiles) g[i] = around[0];
  }

  // 3. Whoever is closed in by a scrub or a wood gets a way out: the shortest one.
  for (let round = 0; round < 15; round++) {
    const now = reach();
    const lost = points.find((i) => before[i] && !now[i]);
    if (lost === undefined) break;
    const from = new Map([[lost, -1]]);
    const todo = [lost];
    let end = -1;
    for (let k = 0; k < todo.length && end < 0; k++) {
      if (now[todo[k]]) end = todo[k];
      else for (const j of beside(todo[k])) if (!from.has(j) && (mine[j] || !blocks.has(g[j]))) from.set(j, todo[k]), todo.push(j);
    }
    for (let i = end; i >= 0; i = from.get(i)) for (let b = -3; b <= 3; b++) for (let a = -3; a <= 3; a++) if (mine[i + b * W + a] && woods.has(g[i + b * W + a])) g[i + b * W + a] = C.dark;
  }
  // The last touches along the borders, also with the land of the neighbours.
  const pale = new Set([C.grass, C.light]);
  paint((c, i) => {
    if (woods.has(c)) return beside(i).some((j) => pale.has(g[j]) && !mine[j]) ? C.dark : undefined;
    return pale.has(c) && beside(i).some((j) => woods.has(g[j]) || g[j] === ASH) ? C.dark : undefined;
  });
  paint((c, i) => (c === C.light && beside(i).some((j) => g[j] === C.dark) ? C.grass : undefined));

  // The dragon bones lie in the fire: the bit of grass below them is ash.
  const [bonesX, bonesY, bonesR] = BONES;
  for (let i = 0; i < SIZE; i++) if (place[i] && Math.hypot(xOf(i) - bonesX, yOf(i) - bonesY) < bonesR + 5 && land.has(g[i])) g[i] = ASH;

  const after = reach();
  for (const i of points) if (before[i] && !after[i]) throw new Error(`the special point at ${xOf(i)}, ${yOf(i)} is closed off`);
  const count = (color) => g.reduce((n, c) => n + (c === color ? 1 : 0), 0);
  console.log("plain: steppe", count(STEPPE), "tall grass", count(TALL), "flowers", count(FLOWERS), "thorn scrub", count(THORN), "ash", count(ASH));
  for (let i = 0; i < SIZE; i++) if (!isPoint[i]) map[i] = g[i];
  return g;
}

module.exports = { addPlain };
