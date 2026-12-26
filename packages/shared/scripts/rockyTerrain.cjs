/*
 * Lays out the land of the Rocky Shore (see Rocky Shore in docs/DESIGN.md), the last one, after stoneTerrain.cjs. The pass, the roads, the
 * wrecks, the places and the creatures stay as they are; the land between them is laid out anew in big areas:
 * - from the sea: shallow water, a beach of shingle and sand, stone, heath; or deep water with cliffs of (layered) rock;
 * - dark grass with pines, and then forest, towards Eldergrove; heath towards the moor of the Driftmoor Coast.
 * The sea takes small bites out of the coast, but the way of the ships stays deep, and the ways of the quest Forty Paces stay open.
 */
const { zoneAt } = require("../src/zones.ts");
const { soft, inPatch, stepsOver, reachOf, withoutPoints } = require("./landTools.cjs");

const [PINE, BIRCH, HEATH, BOG, SHINGLE, DUNE, LAYERED] = [0x1c4a3f, 0x7d7a3a, 0x96628f, 0x3a2d22, 0xa39c92, 0xd9b85c, 0x7a5c48];
/** The other kinds of land that the scripts before this one make: what a ball can walk on, and what blocks. */
const OTHERS = [
  0x6b7430, 0x8e8882, 0x9c8466, 0x574b47, 0xc4b13c, 0x2b2b36, 0x4b3f78, 0xb8a68e, 0x86a860, 0xc9ac74, 0x2f7d52, 0x85745e, 0x8b8f5a, 0xe2ba50, 0xa3a03c, 0x7ea24a, 0xb3a14e, 0x8fb04a,
];
const OTHER_BLOCKS = [0x5b8a80, 0x5a9fc4, 0x6f6d75, 0x1a1614, 0x2d3b12, 0xf4f0e4, 0x35483f, 0x5e6a2a];
/** The special points of the lamps. */
const [HIGH_LAMP, LOW_LAMP] = [0x8f6910, 0xc49832];

/** The big areas: [middle x, y, half width, half height] of rough patches (tiles). */
const FOREST_AT = [[1455, 945, 40, 34], [1420, 960, 18, 30]];
const ROCK_AT = [[1640, 1235, 40, 16], [1490, 1225, 34, 24], [1560, 1130, 36, 16], [1385, 1140, 20, 10], [1590, 1010, 20, 12], [1370, 1010, 18, 12]];
const LAYERED_AT = [
  [1500, 1145, 50, 16], [1455, 1190, 26, 34], [1590, 1205, 46, 20], [1660, 1238, 36, 10], [1550, 1240, 40, 12], [1625, 1128, 14, 14],
  [1668, 1155, 16, 24], [1738, 1150, 12, 24], [1482, 1085, 14, 12], [1385, 1145, 26, 12], [1300, 1195, 18, 14], [1760, 1100, 16, 18],
  [1410, 1050, 20, 14], [1700, 1215, 22, 8], [1500, 1030, 16, 9], [1340, 1140, 14, 10], [1625, 1040, 18, 10],
];
const PINES_AT = [[1395, 1020, 34, 18], [1350, 1080, 18, 34], [1450, 985, 26, 16], [1575, 1015, 24, 12], [1340, 1125, 20, 12], [1690, 1125, 14, 18], [1430, 1010, 20, 14]];
const DARK_AT = [[1450, 950, 70, 60], [1400, 1015, 60, 40], [1350, 1090, 34, 60], [1460, 985, 50, 26], [1690, 1110, 34, 30], [1570, 1000, 50, 26]];
const HEATH_AT = [[1540, 1020, 70, 26], [1640, 1035, 60, 30], [1690, 1070, 60, 22], [1700, 1120, 32, 30], [1540, 1195, 60, 28], [1480, 1010, 34, 18]];
const SAND_AT = [[1555, 1058, 56, 22], [1450, 1090, 26, 16], [1645, 1100, 14, 20], [1735, 1105, 18, 22], [1665, 1122, 14, 10], [1330, 1165, 30, 16]];
const SHINGLE_AT = [
  [1430, 1095, 64, 26], [1310, 1160, 40, 34], [1500, 1075, 30, 18], [1610, 1075, 34, 20], [1650, 1110, 30, 24], [1740, 1110, 26, 30],
  [1420, 1165, 30, 14], [1600, 1160, 40, 18], [1700, 1190, 34, 24],
];
/** Here the sea takes the corner of the coast east of Sirens' Rock. */
const SEA_AT = [[1379, 1168, 11, 8], [1382, 1154, 8, 6]];
/** The Old Watchtower, Sirens' Rock, the Grey Gull, Smugglers' Cave and the lamps on the cape keep their land: [middle x, y, half width, half height]. */
const PLACES = [[1530, 985, 21, 17], [1332, 1163, 30, 23], [1568, 1070, 34, 13], [1712, 1185, 19, 15], [1687, 1193, 12, 13]];
/** The ways of the people in Forty Paces (see COAST_ROAD and ALDOUS_WALK in src/fortyPaces.ts): nothing that blocks comes near them. */
const WAYS = [
  [[1794, 975], [1748, 1061], [1706, 1064], [1666, 1077], [1637, 1077], [1627, 1071], [1622, 1071], [1614, 1063], [1602, 1063]],
  [[1689, 1201], [1713, 1175], [1714, 1133], [1689, 1108], [1689, 1101], [1698, 1077], [1698, 1071], [1686, 1070], [1666, 1077]],
  [[1622, 1071], [1616, 1065], [1590, 1065], [1586, 1069]],
  [[1602, 1063], [1555, 1061]],
];
/** All of it lies below this row (tiles). */
const NORTH = 880;
/** South of this row no forest comes in from the neighbours. */
const FOREST_END = 1010;
/** The way of the ships is deep this many tiles to both sides of the line of the lamps. */
const SHIP_ROOM = 8;

/** Lays out the land in `g`, and returns it once more without the special points. */
function addRocky({ g: map, W, H, C }) {
  const SIZE = W * H;
  const START = NORTH * W;
  const { g, points } = withoutPoints(map, new Set([...Object.values(C), PINE, BIRCH, HEATH, BOG, SHINGLE, DUNE, LAYERED, ...OTHERS, ...OTHER_BLOCKS]), W);
  const was = g.slice();
  const xOf = (i) => i % W;
  const yOf = (i) => Math.floor(i / W);

  const blocks = new Set([C.water, C.rock, C.volcano, C.ash, C.lava, C.snowMt, C.forest, C.house, C.wall, C.ship, C.door, PINE, BIRCH, LAYERED, ...OTHER_BLOCKS]);
  const hard = new Set([C.rock, LAYERED, PINE, C.forest]);
  const soils = new Set([C.rock, LAYERED, PINE, C.dark, C.stone, C.forest, HEATH, C.sand, SHINGLE]);
  const beach = new Set([C.sand, SHINGLE]);
  const sea = new Set([C.water, C.shallow]);
  const pale = new Set([C.grass, C.light]);
  const beside = (i) => [xOf(i) > 0 ? i - 1 : -1, xOf(i) < W - 1 ? i + 1 : -1, i - W, i + W].filter((j) => j >= 0 && j < SIZE);
  const stepsTo = (test, most) => stepsOver(W, H, test, most);
  const reach = () => reachOf(g, blocks, W, H);
  /** The patches of tiles for which the test holds; `same` says if two neighbours belong together. */
  const patches = (test, same = () => true) => {
    const seen = new Uint8Array(SIZE);
    const found = [];
    for (let start = START; start < SIZE; start++) {
      if (seen[start] || !test(start)) continue;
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
  /** The tiles this script lays out. */
  const mine = new Uint8Array(SIZE);
  const paintable = new Set([...soils, C.grass, C.light, BOG, DUNE, BIRCH, C.shallow]);
  for (let i = START; i < SIZE; i++) {
    const [x, y] = [xOf(i), yOf(i)];
    if (zoneAt("town", x * 10 + 5, y * 10 + 5)?.name === "Rocky Shore") own[i] = 1;
    if (PLACES.some(([a, b, u, v]) => Math.hypot((x - a) / u, (y - b) / v) < 0.86 + soft(x, y, 15, 5) * 0.35)) place[i] = 1;
    if (own[i] && !place[i] && paintable.has(was[i])) mine[i] = 1;
  }
  const before = reach();
  const isPoint = new Uint8Array(SIZE);
  for (const i of points) isPoint[i] = 1;
  const way = new Uint8Array(SIZE);
  for (const line of WAYS) {
    for (let k = 1; k < line.length; k++) {
      const [[a, b], [c, d]] = [line[k - 1], line[k]];
      const n = Math.ceil(Math.hypot(c - a, d - b));
      for (let t = 0; t <= n; t++) way[Math.round(b + ((d - b) * t) / n) * W + Math.round(a + ((c - a) * t) / n)] = 1;
    }
  }
  /** Gives every tile the color that the function returns (nothing: it stays). It gets the color, the tile and some noise. */
  const paint = (colorOf) => {
    const change = [];
    for (let i = START; i < SIZE; i++) {
      if (!mine[i]) continue;
      const color = colorOf(g[i], i, soft(xOf(i), yOf(i), 11, 63));
      if (color !== undefined) change.push([i, color]);
    }
    for (const [i, color] of change) g[i] = color;
  };

  const toWay = stepsTo((i) => way[i] === 1, 14);
  const toPoint = stepsTo((i) => isPoint[i] === 1, 18);
  const toRoad = stepsTo((i) => was[i] === C.ground || was[i] === C.pier, 14);
  const toPlace = stepsTo((i) => place[i] === 1, 10);
  const toWater = stepsTo((i) => was[i] === C.water, 60);
  const toOutside = (kinds) => stepsTo((i) => !own[i] && kinds.includes(was[i]), 40);
  const toForest = toOutside([C.forest, BIRCH]);
  const toHeath = toOutside([HEATH]);
  const toGreen = toOutside([C.forest, BIRCH, C.dark, C.grass, C.light, PINE]);

  // 1. What lies where.
  const inOne = (list, x, y, s) => list.some((p, k) => inPatch(x, y, p, s + k * 3, 0.5, 14));
  paint((_, i) => {
    const [x, y] = [xOf(i), yOf(i)];
    const [n, m] = [soft(x, y, 17, 41), soft(x, y, 44, 45)];
    if (was[i] === C.shallow) return C.shallow;
    const mayBlock = toPoint[i] > 6 + soft(x, y, 7, 81) * 3 && toRoad[i] > 4 + n * 2 && toPlace[i] > 3 && toWay[i] > 6 + soft(x, y, 9, 44) * 6;
    const inland = toWater[i];
    if (mayBlock && inland > 10 && ((toForest[i] < 16 + n * 7 + m * 22 && y < FOREST_END) || inOne(FOREST_AT, x, y, 240))) return C.forest;
    if (mayBlock && inOne(LAYERED_AT, x, y, 700)) return LAYERED;
    const wide = soft(x, y, 24, 91) * 12;
    if (inland < 15 + wide && inOne(SAND_AT, x, y, 900)) return C.sand;
    if (inland < 17 + wide && inOne(SHINGLE_AT, x, y, 820)) return SHINGLE;
    if (mayBlock && inOne(ROCK_AT, x, y, 300)) return C.rock;
    if (mayBlock && inland > 10 && inOne(PINES_AT, x, y, 360)) return PINE;
    if (inland > 8 && (toHeath[i] < 10 + n * 5 + m * 14 || inOne(HEATH_AT, x, y, 540))) return HEATH;
    if (inland > 8 && (inOne(DARK_AT, x, y, 480) || toGreen[i] < 10 + n * 6 + m * 8)) return C.dark;
    return C.stone;
  });
  // The bites of the sea, so that no edge of the coast stays straight.
  for (let i = START; i < SIZE; i++) {
    const [x, y] = [xOf(i), yOf(i)];
    if (!mine[i] || y === H - 1 || toPoint[i] <= 7 || toWay[i] <= 9 || toRoad[i] <= 9 || toPlace[i] <= 5) continue;
    if (toWater[i] <= soft(x, y, 13, 131) * 11 + 1 || SEA_AT.some((p, k) => inPatch(x, y, p, 1000 + k * 3, 0.5, 2))) (g[i] = C.water), (mine[i] = 0);
  }

  // 2. Smooth edges, strips between what may not touch, and scraps that join what lies around them.
  const smooth = () =>
    paint((c, i) => {
      if (c === C.shallow) return;
      const count = new Map();
      for (let b = -1; b < 2; b++) {
        for (let a = -1; a < 2; a++) {
          const j = i + b * W + a;
          if (j < SIZE && mine[j] && soils.has(g[j])) count.set(g[j], (count.get(g[j]) ?? 0) + 1);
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
        if (around.size === 0) look(() => true);
        const color = most(around);
        if (color === undefined) continue;
        for (const i of tiles) if (mine[i]) g[i] = color;
        changed = true;
      }
      if (!changed) return;
    }
  };
  const addStrips = () => {
    const toBeach = stepsTo((i) => beach.has(g[i]), 8);
    const toTrees = stepsTo((i) => g[i] === C.forest || g[i] === BIRCH, 8);
    const toPale = stepsTo((i) => pale.has(g[i]) && !place[i], 8);
    const toSea = stepsTo((i) => sea.has(g[i]), 8);
    paint((c, i, n) => ([C.dark, HEATH, C.forest, PINE].includes(c) && (toBeach[i] < 4 + n * 1.5 || toSea[i] < 5 + n * 2) ? C.stone : undefined));
    paint((c, i, n) => {
      if ([C.stone, HEATH, PINE].includes(c) && toTrees[i] < 4 + n * 1.5 && toBeach[i] > 8 && toSea[i] > 7) return C.dark;
      if (c === C.forest && toPale[i] < 4 + n) return C.dark;
      if ((c === C.stone || c === HEATH) && toPale[i] < 4 + n * 1.5) return C.dark;
    });
  };
  for (let round = 0; round < 3; round++) smooth();
  joinScraps(200);
  for (let round = 0; round < 2; round++) addStrips(), joinScraps(150);

  // 3. A way to every creature that is closed in.
  const openWays = () => {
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
            const c = d + 1 + (hard.has(g[j]) ? 2 : 0);
            if (cost.get(j) <= c) continue;
            cost.set(j, c);
            from.set(j, i);
            (line[c] ??= []).push(j);
          }
        }
      }
      for (let i = end; i >= 0; i = from.get(i)) {
        const wide = 3.6 + soft(xOf(i), yOf(i), 13, 78) * 2;
        for (let b = -5; b <= 5; b++) for (let a = -5; a <= 5; a++) if (Math.hypot(a, b) < wide && mine[i + b * W + a] && hard.has(g[i + b * W + a])) g[i + b * W + a] = C.stone;
      }
    }
  };
  openWays();
  addStrips();
  joinScraps(130);
  openWays();
  addStrips();

  // 4. Rocks in the sea that nobody can reach have no beach, and the smallest go under.
  const dry = reach();
  for (const tiles of patches((i) => own[i] === 1 && !sea.has(g[i]))) {
    if (tiles.length >= 500 || tiles.some((i) => dry[i])) continue;
    for (const i of tiles) if (mine[i]) g[i] = tiles.length < 30 ? C.water : C.stone;
  }
  for (let round = 0; round < 2; round++) smooth();
  joinScraps(110);
  addStrips();

  // Glades that nobody can reach any more become forest, also where they go on outside the zone, or rock at the ponds.
  const covered = reach();
  const toPond = stepsTo((i) => sea.has(g[i]), 6);
  for (const tiles of patches((i) => !blocks.has(g[i]) && !covered[i])) {
    if (!tiles.some((i) => mine[i]) || tiles.some((i) => isPoint[i] || yOf(i) >= FOREST_END)) continue;
    for (const i of tiles) if (mine[i] || (before[i] && (soils.has(g[i]) || pale.has(g[i])))) g[i] = toPond[i] < 6 ? C.rock : C.forest;
  }

  // 5. A rim of shallow water along the beaches, away from the sharks and the way of the ships.
  const lamps = (color) => points.filter((i) => map[i] === color).map((i) => ({ x: xOf(i), y: yOf(i) }));
  const lights = lamps(HIGH_LAMP).map((high) => {
    const far = (low) => Math.hypot(low.x - high.x, low.y - high.y);
    const low = lamps(LOW_LAMP).sort((a, b) => far(a) - far(b))[0];
    return { high, dx: (low.x - high.x) / far(low), dy: (low.y - high.y) / far(low) };
  });
  if (lights.length !== 2) throw new Error("there are two pairs of lamps on the Rocky Shore");
  const onShipWay = (i) =>
    lights.some(({ high, dx, dy }) => {
      const [a, b] = [xOf(i) - high.x, yOf(i) - high.y];
      return a * dx + b * dy > 0 && Math.abs(a * dy - b * dx) < SHIP_ROOM;
    });
  const toBeach = stepsTo((i) => beach.has(g[i]) && own[i] === 1, 12);
  const toSwimmer = stepsTo((i) => isPoint[i] === 1 && was[i] === C.water, 10);
  for (let i = START; i < SIZE; i++) {
    if (own[i] && g[i] === C.water && toBeach[i] < 3.5 + soft(xOf(i), yOf(i), 10, 12) * 6 && toSwimmer[i] > 7 && !onShipWay(i)) g[i] = C.shallow;
  }

  // 6. Every special point stands in the land around it, and can still be reached.
  for (const i of points) {
    if (!own[i]) continue;
    const around = new Map();
    for (const j of beside(i)) around.set(g[j], (around.get(g[j]) ?? 0) + 1);
    g[i] = most(around);
  }
  const after = reach();
  for (const i of points) if (before[i] && !after[i]) throw new Error(`the special point at ${xOf(i)}, ${yOf(i)} is closed off`);
  const count = (color) => g.reduce((n, c, i) => n + (own[i] && c === color ? 1 : 0), 0);
  console.log("rocky: heath", count(HEATH), "stone", count(C.stone), "layered rock", count(LAYERED), "shingle", count(SHINGLE), "sand", count(C.sand));
  for (let i = 0; i < SIZE; i++) if (!isPoint[i]) map[i] = g[i];
  return g;
}

module.exports = { addRocky };
