/*
 * Lays out the land around Driftmoor (see The land around the town in docs/DESIGN.md), the last one, after rockyTerrain.cjs: the land
 * outside the wall that is in no zone, and a rim of the zones around it, so that no border of a zone shows:
 * - first the roads: one bridge over the river, one road south of the town, and trails that lead somewhere; and the forest lake with its pier;
 * - then the land in big areas: grass and flowers around the wall, woods, the quarry with its rocks, and tundra around the frozen lake;
 * - a wall of snowy mountains and pines around the Frost Archers, with one way in on the far side from the town.
 * The town itself, the places in it where people work, and the creatures stay as they are.
 */
const { zoneAt } = require("../src/zones.ts");
const { soft, inPatch, stepsOver, reachOf, withoutPoints } = require("./landTools.cjs");

const [PINE, BIRCH, HEATH, LAYERED, TUNDRA, SCREE, MEADOW, FLOWERS, SNOW_PINE] = [0x1c4a3f, 0x7d7a3a, 0x96628f, 0x7a5c48, 0x9c8466, 0xb8a68e, 0x86a860, 0x8fb04a, 0x5b8a80];
/** Moss, ferns and ash of Eldergrove. */
const FOREST_FLOORS = [0x6b7430, 0x2f7d52, 0x8e8882];
/** The other kinds of land that the scripts before this one make: what a ball can walk on, and what blocks. */
const OTHERS = [0x3a2d22, 0xa39c92, 0xd9b85c, 0x574b47, 0xc4b13c, 0x2b2b36, 0x4b3f78, 0xc9ac74, 0x85745e, 0x8b8f5a, 0xe2ba50, 0xa3a03c, 0x7ea24a, 0xb3a14e];
const OTHER_BLOCKS = [0x5a9fc4, 0x6f6d75, 0x1a1614, 0x2d3b12, 0xf4f0e4, 0x35483f, 0x5e6a2a];

/** All of it lies between these tiles: [left, top, right, bottom]. */
const [LEFT, TOP, RIGHT, BOTTOM] = [1040, 355, 1760, 975];
/** The special points of the ore rocks, which lie on stone, and the baby snow foxes, which live on snow. */
const [ORE_ROCK, SNOW_FOX] = [0x8c6239, 0xd6eef6];
/** The baby goblins, crows and mosquitoes, which live on grass. */
const BABIES = new Set([0x66561a, 0xc9b3cd, 0x9a32cf]);
/** Nothing that blocks comes near the signposts at the gates and the campfire of the woodcutter (see src/landmarks.ts). */
const OPEN_AT = [[1465, 497], [1457, 709], [1358, 602], [1612, 713]];

/** The camp of the Frost Archers, Goblin Village and two lairs keep their land: [middle x, y, half width, half height]. */
const PLACES = [[1545, 516, 22, 22], [1290, 771, 33, 27], [1358, 800, 19, 17], [1198, 566, 20, 16]];
/** The part of Eldergrove west of the town that is laid out anew too. */
const WEST = [1285, 700, 98, 142];
/** The Frost Archers, and the direction of the way in to them: away from the town. */
const CAMP = [1545, 515];
const WAY_IN = Math.atan2(-22, 30);

/** Bits of road that go: the crossing without a bridge, the double road and the double link south of the town, and loose ends: [left, top, right, bottom]. */
const OLD_ROADS = [[1126, 685, 1140, 700], [1140, 640, 1350, 712], [1282, 618, 1297, 650], [1370, 700, 1431, 757], [1370, 750, 1428, 942], [1058, 870, 1080, 887]];
/** The bridge that led nowhere: [left, top, right, bottom]. */
const OLD_BRIDGE = [1232, 640, 1283, 667];
const BRIDGE = [[1269, 662], [1231, 640]];
/** The new roads, away from the creatures so that they are safe: half their width, and the points they go through. */
const ROADS = [
  [3.7, [[1363, 616], [1354, 640], [1323, 656], [1294, 664], [1269, 662]]], // from the west gate to the bridge,
  [3.7, [[1231, 640], [1214, 646], [1184, 650], [1154, 668], [1120, 680]]], // and on along the north bank
  [2.7, [[1292, 531], [1283, 545], [1262, 552], [1240, 561], [1225, 580], [1208, 600], [1194, 616], [1187, 632], [1184, 648]]], // the trail from the north, along the lake
  [3, [[1302, 664], [1312, 681], [1336, 691], [1355, 709], [1368, 728], [1390, 742], [1414, 746], [1441, 742]]], // around the town to the south road
  [2.7, [[1433, 850], [1417, 851], [1398, 853], [1375, 847], [1350, 834], [1325, 841], [1304, 832], [1296, 814], [1292, 794]]], // to Goblin Village
  [3, [[1435, 916], [1427, 931], [1412, 940], [1392, 945]]], // to the Treehouses
];
/** The forest lake: [middle x, y, half width, half height]; its island; and the pier with a deck across its end. */
const LAKE = [1290, 597, 50, 42];
const ISLAND = [1317, 588];
const PIER = [[1345, 612], [1326, 611], [1306, 612]];
const PIER_END = [[1306, 604], [1306, 620]];

/** The big areas: [middle x, y, half width, half height] of rough patches (tiles). */
const QUARRY_AT = [1432, 420, 44, 34];
const CLEARING_AT = [1624, 712, 64, 58];
const ROCK_AT = [[1370, 440, 26, 40], [1405, 385, 44, 16], [1385, 475, 16, 14], [1480, 440, 10, 22], [1575, 600, 18, 40], [1500, 480, 16, 12], [1470, 400, 12, 16]];
const LAYERED_AT = [[1385, 410, 16, 26], [1450, 378, 26, 10], [1475, 462, 14, 10], [1562, 575, 16, 16]];
const PINES_AT = [[1385, 488, 26, 10], [1430, 480, 16, 8], [1535, 575, 20, 26], [1505, 505, 12, 14], [1560, 640, 14, 14], [1570, 625, 14, 20]];
const FOREST_AT = [
  [1310, 632, 24, 14], [1262, 600, 8, 14], [1322, 668, 20, 8], [1560, 668, 30, 16], [1535, 745, 26, 40], [1590, 790, 60, 24], [1680, 770, 28, 40],
  [1700, 700, 18, 30], [1650, 800, 50, 20], [1335, 650, 24, 22], [1345, 560, 12, 40], [1625, 645, 20, 10],
];
const BIRCH_AT = [
  [1409, 800, 17, 34], [1228, 752, 30, 34], [1328, 735, 24, 30], [1262, 712, 34, 13], [1240, 808, 36, 16], [1510, 765, 26, 16], [1385, 725, 34, 14],
  [1705, 735, 14, 26], [1345, 690, 26, 16],
];
const GLADE_AT = [[1672, 768, 20, 20]];
const FLOWERS_AT = [[1292, 722, 20, 12], [1212, 700, 18, 12], [1545, 690, 22, 18], [1500, 735, 26, 16], [1620, 730, 22, 16], [1532, 625, 16, 14]];
const SCREE_AT = [[1432, 420, 56, 42], [1480, 480, 30, 20]];
const MEADOW_AT = [[1520, 480, 40, 30], [1525, 560, 30, 34], [1480, 490, 24, 16]];

/** The points of a smooth line through these points, close to each other. */
function smoothLine(points) {
  const at = (k) => points[Math.max(0, Math.min(points.length - 1, k))];
  const line = [];
  for (let k = 1; k < points.length; k++) {
    for (let u = 0; u <= 1; u += 0.01) {
      line.push(
        [0, 1].map((a) => {
          const [p, q, r, s] = [at(k - 2)[a], at(k - 1)[a], at(k)[a], at(k + 1)[a]];
          return 0.5 * (2 * q + (r - p) * u + (2 * p - 5 * q + 4 * r - s) * u * u + (3 * q - p - 3 * r + s) * u * u * u);
        }),
      );
    }
  }
  return line;
}

/** Lays out the land in `g`, and returns it once more without the special points. */
function addTownLand({ g: map, W, H, C }) {
  const SIZE = W * H;
  const terrains = new Set([...Object.values(C), PINE, BIRCH, HEATH, LAYERED, TUNDRA, SCREE, MEADOW, FLOWERS, SNOW_PINE, ...FOREST_FLOORS, ...OTHERS, ...OTHER_BLOCKS]);
  const { g, points } = withoutPoints(map, terrains, W);
  const xOf = (i) => i % W;
  const yOf = (i) => Math.floor(i / W);
  const beside = (i) => [i - 1, i + 1, i - W, i + W]; // never at the edge of the map

  const woods = new Set([C.forest, BIRCH, PINE]);
  const hard = new Set([C.rock, LAYERED, ...woods, C.snowMt, SNOW_PINE]);
  const blocks = new Set([C.water, C.volcano, C.ash, C.lava, C.house, C.wall, C.ship, C.door, ...hard, ...OTHER_BLOCKS]);
  const pale = new Set([C.grass, C.light, FLOWERS]);
  const white = new Set([C.snow, C.snowGr, C.ice, SNOW_PINE]);
  const cold = new Set([...white, C.snowMt, TUNDRA]);
  const soils = new Set([C.grass, C.dark, C.light, C.stone, C.snowGr, C.snow, TUNDRA, SCREE, MEADOW, FLOWERS, ...hard]);
  const land = new Set([...soils, HEATH]);
  const stepsTo = (test, most) => stepsOver(W, H, test, most);
  const reach = () => reachOf(g, blocks, W, H);
  /** The color that is counted most, or nothing. */
  const most = (count) => [...count].sort((a, b) => b[1] - a[1])[0]?.[0];
  const count = (tiles) => tiles.reduce((counts, i) => counts.set(g[i], (counts.get(g[i]) ?? 0) + 1), new Map());
  const each = (visit) => {
    for (let y = TOP + 1; y < BOTTOM; y++) for (let x = LEFT + 1; x < RIGHT; x++) visit(y * W + x, x, y);
  };
  const inBox = (i) => xOf(i) > LEFT && xOf(i) < RIGHT && yOf(i) > TOP && yOf(i) < BOTTOM;
  const inBoxes = (boxes, visit) => {
    for (const [x0, y0, x1, y1] of boxes) for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) visit(y * W + x, x, y);
  };
  const isPoint = new Uint8Array(SIZE);
  for (const i of points) isPoint[i] = 1;
  const before = reach();

  // 1. The lake, the bridge and the roads.
  /** The tiles that this step changed. */
  const changed = new Uint8Array(SIZE);
  const draw = (line, halfWidth, color, rough = 0, fits = () => true) => {
    for (const [x, y] of smoothLine(line)) {
      for (let b = -6; b <= 6; b++) {
        for (let a = -6; a <= 6; a++) {
          const [u, v] = [Math.round(x + a), Math.round(y + b)];
          const i = v * W + u;
          if (Math.hypot(u - x, v - y) < halfWidth + soft(u, v, 9, 311) * rough && fits(g[i])) (g[i] = color), (changed[i] = 1);
        }
      }
    }
  };
  const isDry = (i) => g[i] !== C.water && g[i] !== C.shallow && g[i] !== C.pier;
  const onLand = points.filter(isDry);
  const old = new Set();
  inBoxes([OLD_BRIDGE], (i) => g[i] === C.pier && old.add(i));
  for (let line = [...old].flatMap(beside).filter((i) => !old.has(i)); line.length; ) {
    const next = [];
    for (const i of line) {
      for (const j of beside(i)) if (old.delete(j)) (g[j] = g[i] === C.ground ? C.dark : g[i]), (changed[j] = 1), next.push(j);
    }
    line = next;
  }
  const smoothTrail = smoothLine(ROADS[2][1]).filter((_, k) => k % 8 === 0);
  const lakeBox = [[1230, 540, 1351, 649]];
  inBoxes(lakeBox, (i, x, y) => {
    const far = Math.hypot((x - LAKE[0]) / LAKE[2], (y - LAKE[1]) / LAKE[3]) + soft(x, y, 26, 321) * 0.3 + soft(x, y, 11, 322) * 0.08;
    if (far >= 1 || !isDry(i) || smoothTrail.some(([u, v]) => Math.hypot(u - x, v - y) < 7)) return;
    if (onLand.every((p) => Math.hypot(xOf(p) - x, yOf(p) - y) >= 6)) (g[i] = C.shallow), (changed[i] = 1);
  });
  const onIsland = (i) => Math.hypot(xOf(i) - ISLAND[0], yOf(i) - ISLAND[1]) < 17;
  const toShore = stepsTo((i) => isDry(i) && !onIsland(i), 12);
  const wet = [];
  inBoxes(lakeBox, (i, x) => g[i] !== C.pier && (!isDry(i) || (onIsland(i) && x < 1330)) && wet.push(i));
  for (const i of wet) {
    const [x, y] = [xOf(i), yOf(i)];
    const n = soft(x, y, 12, 301);
    const fromMiddle = Math.hypot((x - ISLAND[0]) / 1.15, y - ISLAND[1]) + n * 3;
    // A ford of shallow water to the island, from the side of the town.
    const t = Math.max(0, Math.min(1, ((x - 1320) * 10 - (y - 582) * 18) / 424));
    const fromFord = Math.hypot(x - 1320 - 10 * t + n * 3, y - 582 + 18 * t);
    if (fromMiddle < 4.6) g[i] = C.light;
    else if (fromMiddle < 7.5) g[i] = C.sand;
    else g[i] = fromMiddle < 10.5 || toShore[i] <= Math.max(2, 3 + n * 2.5) || fromFord < 3.4 ? C.shallow : C.water;
  }
  const isPlace = (x, y) => PLACES.some(([a, b, u, v]) => Math.hypot((x - a) / u, (y - b) / v) < 1);
  inBoxes(OLD_ROADS, (i, x, y) => {
    if (g[i] === C.ground && !isPlace(x, y)) (g[i] = C.dark), (changed[i] = 1);
  });
  for (const [halfWidth, line] of ROADS) draw(line, halfWidth, C.ground, 0.8, (c) => ![C.water, C.shallow, C.pier, C.house].includes(c));
  const toBank = stepsTo(isDry, 5);
  inBoxes([[1120, 540, 1351, 729]], (i, x, y) => {
    if (g[i] === C.water && toBank[i] <= 2 + soft(x, y, 12, 301)) g[i] = C.shallow;
  });
  draw(BRIDGE, 3.8, C.pier);
  draw(PIER, 4.5, C.pier);
  draw(PIER_END, 3.4, C.pier);
  // Bits of shallow water that the new roads and the bridge cut off from the river dry up.
  const pooled = new Set();
  inBoxes([[1120, 540, 1351, 729]], (start) => {
    if (g[start] !== C.shallow || pooled.has(start)) return;
    const pool = new Set([start]);
    for (const i of pool) for (const j of beside(i)) if (g[j] === C.shallow) pool.add(j);
    const isCutOff = ![...pool].some((i) => beside(i).some((j) => g[j] === C.water));
    for (const i of pool) if ((pooled.add(i), isCutOff)) (g[i] = C.dark), (changed[i] = 1);
  });
  const was = g.slice();

  // 2. Which land is laid out anew.
  const town = new Uint8Array(SIZE);
  const inside = [640 * W + 1449];
  town[inside[0]] = 1;
  for (let k = 0; k < inside.length; k++) for (const j of beside(inside[k])) if (!town[j] && was[j] !== C.gate) (town[j] = 1), was[j] !== C.wall && inside.push(j);
  if (inside.length > 40000) throw new Error("the wall of the town has a hole");
  const place = new Uint8Array(SIZE);
  const own = new Uint8Array(SIZE);
  const inEldergrove = new Uint8Array(SIZE);
  each((i, x, y) => {
    const zone = zoneAt("town", x * 10 + 5, y * 10 + 5);
    if (zone === null && !town[i]) own[i] = 1;
    if (zone?.name === "Eldergrove") inEldergrove[i] = 1;
    if (PLACES.some(([a, b, u, v]) => Math.hypot((x - a) / u, (y - b) / v) < 0.95 + soft(x, y, 15, 5) * 0.2)) place[i] = 1;
  });
  const mine = new Uint8Array(SIZE);
  /** The snowy ridge east of the camp, which becomes bare rock. */
  const ridge = new Uint8Array(SIZE);
  const toOwn = stepsTo((i) => own[i] === 1, 40);
  const toChange = stepsTo((i) => changed[i] === 1, 9);
  const fromCamp = (x, y) => Math.hypot(x - CAMP[0], y - CAMP[1]);
  each((i, x, y) => {
    if (town[i] || place[i] || !land.has(was[i])) return;
    if (own[i] || toOwn[i] < 9 + soft(x, y, 24, 9) * 13 + soft(x, y, 50, 10) * 8) mine[i] = 1;
    else if ((inEldergrove[i] && inPatch(x, y, WEST, 960, 0.3, 10)) || fromCamp(x, y) < 54 + soft(x, y, 20, 77) * 8) mine[i] = 1;
    else if (Math.hypot((x - 1570) / 62, (y - 505) / 62) < 1 && was[i] === C.snowMt) mine[i] = ridge[i] = 1;
    else if (toChange[i] < 6 + soft(x, y, 14, 331) * 3) mine[i] = 1;
  });
  /** What lies just outside comes in: the nearest land outside, and how far away it is. */
  const outside = new Int32Array(SIZE).fill(-1);
  const toOutside = new Uint8Array(SIZE).fill(255);
  let edge = [];
  each((i) => {
    if (!mine[i] && !town[i] && !place[i] && land.has(was[i])) (outside[i] = was[i]), (toOutside[i] = 0), edge.push(i);
  });
  for (let n = 1; n < 50 && edge.length; n++) {
    const next = [];
    for (const i of edge) for (const j of beside(i)) if (inBox(j) && mine[j] && toOutside[j] === 255) (toOutside[j] = n), (outside[j] = outside[i]), next.push(j);
    edge = next;
  }

  /** The wall around the Frost Archers: nothing smooths it away. */
  const fixed = new Uint8Array(SIZE);
  /** Gives every tile the color that the function returns (nothing: it stays). It gets the color, the tile, some noise and the place. */
  const paint = (colorOf) => {
    const change = [];
    each((i, x, y) => {
      if (!mine[i] || fixed[i]) return;
      const color = colorOf(g[i], i, soft(x, y, 11, 63), x, y);
      if (color !== undefined) change.push([i, color]);
    });
    for (const [i, color] of change) g[i] = color;
  };

  // 3. What lies where.
  const open = new Set(OPEN_AT.map(([x, y]) => y * W + x));
  const toPoint = stepsTo((i) => isPoint[i] === 1 || open.has(i), 18);
  const toBaby = stepsTo((i) => own[i] === 1 && BABIES.has(map[i]), 24);
  const toOre = stepsTo((i) => map[i] === ORE_ROCK, 10);
  const toFox = stepsTo((i) => map[i] === SNOW_FOX, 18);
  const toRoad = stepsTo((i) => [C.ground, C.pier, C.gate].includes(was[i]), 14);
  const toWall = stepsTo((i) => town[i] === 1, 40);
  const toIce = stepsTo((i) => was[i] === C.ice && xOf(i) > 1480 && xOf(i) < 1660 && yOf(i) > 380, 60);
  const toWater = stepsTo((i) => was[i] === C.water || was[i] === C.shallow, 20);
  const toPlace = stepsTo((i) => place[i] === 1, 8);
  const inOne = (list, x, y, s, rough = 0.5, bend = 12) => list.some((p, k) => inPatch(x, y, p, s + k * 3, rough, bend));
  paint((c, i, _, x, y) => {
    const [n, m] = [soft(x, y, 17, 41), soft(x, y, 44, 45)];
    if (x < 1225 && y > 640 && toWater[i] < 20 && toRoad[i] < 24 && inEldergrove[i]) return C.dark;
    const mayBlock = toPoint[i] > 5 + soft(x, y, 7, 81) * 3 && toRoad[i] > 5 + n * 5 + m * 3 && toWall[i] > 8 + n * 4 + m * 6 && toPlace[i] > 3 && toBaby[i] > 17 + n * 4;
    if (toFox[i] < 11 + n * 5) return C.snowGr;
    if (toOre[i] < 6 + n * 3) return C.stone;
    if (toBaby[i] < 13 + n * 4) return C.grass;
    if (ridge[i]) return inOne(LAYERED_AT, x, y, 700) || m > 0.05 ? LAYERED : C.rock;
    // The frozen lake: ice, snow, tundra.
    const ice = toIce[i];
    if (ice < 4 + n * 4) return c === C.snow ? C.snow : C.snowGr;
    if (ice < 9 + n * 5 + m * 8 && toWall[i] > 20) return mayBlock && soft(x, y, 20, 120) > 0.28 ? SNOW_PINE : C.snowGr;
    if (ice < 22 + n * 7 + m * 12 && toWall[i] > 14) return TUNDRA;
    if (toOutside[i] < 7 + n * 7 + m * 10 && (mayBlock || !hard.has(outside[i])) && ![C.grass, C.light].includes(outside[i])) return outside[i];
    // The quarry.
    if (inPatch(x, y, QUARRY_AT, 20, 0.4, 8)) return C.stone;
    if (y < 500 && x + soft(x, y, 26, 55) * 30 < 1477 && toWall[i] > 12 + n * 4) {
      if (mayBlock && inOne(LAYERED_AT, x, y, 700)) return LAYERED;
      if (mayBlock && inOne(ROCK_AT, x, y, 300)) return C.rock;
      if (inOne(SCREE_AT, x, y, 800)) return SCREE;
      if (mayBlock && y < 455) return C.rock;
    }
    // The clearing of the woodcutter, the woods and the green around the town.
    if (inPatch(x, y, CLEARING_AT, 30, 0.35, 12) || inOne(GLADE_AT, x, y, 950, 0.3, 6)) return inOne(FLOWERS_AT, x, y, 900) && toPoint[i] > 3 ? FLOWERS : C.grass;
    if (mayBlock) {
      if (inOne(LAYERED_AT, x, y, 700)) return LAYERED;
      if (inOne(ROCK_AT, x, y, 300)) return C.rock;
      if (inOne(PINES_AT, x, y, 360) && fromCamp(x, y) > 44) return PINE;
      if (inOne(BIRCH_AT, x, y, 420)) return BIRCH;
      if (inOne(FOREST_AT, x, y, 240)) return C.forest;
    }
    if (inOne(MEADOW_AT, x, y, 620) && toWall[i] > 14 + n * 5) return MEADOW;
    if (inOne(FLOWERS_AT, x, y, 900)) return FLOWERS;
    if (toWall[i] > 18 + n * 8 + m * 8 && y < 500) return m + n * 0.5 > 0.12 ? SCREE : MEADOW;
    if (toWall[i] > 20 + n * 8 + m * 8 && y + m * 70 + n * 24 < 612) return C.dark;
    return C.grass;
  });
  each((i, x, y) => {
    const [n, m] = [soft(x, y, 17, 41), soft(x, y, 44, 45)];
    if (!mine[i] || fromCamp(x, y) >= Math.max(33, 35 + n * 8 + m * 22 + soft(x, y, 28, 46) * 12)) return;
    const turn = Math.atan2(y - CAMP[1], x - CAMP[0]) - WAY_IN + n * 0.12;
    g[i] = Math.abs(turn) < 0.2 ? C.snowGr : soft(x, y, 30, 88) > 0.1 ? SNOW_PINE : C.snowMt;
    fixed[i] = 1;
  });

  // 4. Smooth edges, strips between what may not touch, and scraps that join what lies around them.
  const smooth = () =>
    paint((_, i) => {
      const around = [-W - 1, -W, -W + 1, -1, 0, 1, W - 1, W, W + 1].map((d) => i + d).filter((j) => mine[j]);
      for (const [color, n] of count(around)) if (n >= 6) return color;
    });
  const patches = () => {
    const seen = new Uint8Array(SIZE);
    const found = [];
    each((start) => {
      if (seen[start] || !mine[start] || !soils.has(g[start])) return;
      const tiles = [start];
      seen[start] = 1;
      for (let k = 0; k < tiles.length; k++) for (const j of beside(tiles[k])) if (!seen[j] && g[j] === g[start] && !town[j]) (seen[j] = 1), tiles.push(j);
      found.push(tiles);
    });
    return found;
  };
  const recolor = (tiles, color) => {
    for (const i of tiles) if (mine[i] && !fixed[i]) g[i] = color;
  };
  const joinScraps = (least) => {
    for (let round = 0; round < 5; round++) {
      let joined = false;
      for (const tiles of patches()) {
        if (tiles.length >= least) continue;
        const around = tiles.flatMap(beside).filter((j) => g[j] !== g[tiles[0]] && soils.has(g[j]) && !town[j]);
        const soft = around.filter((j) => !hard.has(g[j]));
        const color = most(count(soft.length ? soft : around));
        if (color !== undefined) recolor(tiles, color), (joined = true);
      }
      if (!joined) return;
    }
  };
  const toKind = (kinds, far = 9) => stepsTo((i) => !town[i] && kinds.has(g[i]), far);
  const addStrips = () => {
    const toCold = toKind(new Set([...white, C.snowMt]));
    paint((c, i, n) => (!cold.has(c) && toCold[i] < 6 + n * 2 ? (c === C.rock || c === LAYERED ? C.snowMt : TUNDRA) : undefined));
    const toTundra = toKind(new Set([TUNDRA]));
    paint((c, i, n) => (pale.has(c) && toTundra[i] < 6 + n * 2 ? C.dark : undefined));
    const toStone = toKind(new Set([C.stone]));
    paint((c, i, n) => (c === MEADOW && toStone[i] < 4 + n ? SCREE : undefined));
    const toBare = toKind(new Set([C.stone, SCREE, MEADOW, HEATH]));
    const toWood = toKind(woods);
    const toLeaves = toKind(new Set([C.forest, BIRCH]));
    paint((c, i, n) => {
      if (pale.has(c) && (toBare[i] < 5 + n * 2 || toWood[i] < 4 + n * 1.5)) return C.dark;
      if ([C.stone, SCREE, MEADOW].includes(c) && toLeaves[i] < 4 + n) return C.dark;
      if (woods.has(c) && (toWall[i] < 5 + n || toWater[i] < 4 + n)) return C.dark;
    });
    const toPines = toKind(new Set([PINE]));
    const toBirches = toKind(new Set([BIRCH]));
    paint((c, i, n) => ((c === BIRCH && toPines[i] < 5 + n) || (c === PINE && toBirches[i] < 5 + n) ? C.dark : undefined));
    const toDark = toKind(new Set([C.dark, TUNDRA, ...woods, C.rock]));
    paint((c, i, n) => ((c === FLOWERS && toDark[i] < 4 + n * 1.5) || (c === C.light && toDark[i] < 5) ? C.grass : undefined));
  };
  for (let round = 0; round < 3; round++) smooth();
  joinScraps(200);
  addStrips();
  for (let round = 0; round < 2; round++) joinScraps(140), addStrips();

  // 5. A way to every creature that is closed in.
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
            const c = d + 1 + Math.round(Math.abs(soft(xOf(j), yOf(j), 16, 77)) * 14) + (hard.has(g[j]) ? 2 : 0);
            if (cost.get(j) <= c) continue;
            cost.set(j, c);
            from.set(j, i);
            (line[c] ??= []).push(j);
          }
        }
      }
      for (let i = end; i >= 0; i = from.get(i)) {
        const wide = 3.8 + soft(xOf(i), yOf(i), 13, 78) * 2;
        for (let b = -5; b <= 5; b++) {
          for (let a = -5; a <= 5; a++) {
            const j = i + b * W + a;
            if (Math.hypot(a, b) < wide && mine[j] && !fixed[j] && hard.has(g[j])) g[j] = C.dark;
          }
        }
      }
    }
  };
  openWays();
  addStrips();
  joinScraps(120);
  addStrips();
  openWays();
  const toFloors = toKind(new Set(FOREST_FLOORS));
  paint((c, i) => (pale.has(c) && toFloors[i] < 4 ? C.dark : undefined));
  const toWhite = toKind(new Set([...white, C.snowMt]));
  paint((c, i) => (!cold.has(c) && toWhite[i] < 4 ? (c === C.rock || c === LAYERED ? C.snowMt : TUNDRA) : undefined));
  const toWood = toKind(woods);
  paint((c, i) => (pale.has(c) && toWood[i] < 4 ? C.dark : undefined));
  const toPale = toKind(pale);
  paint((c, i) => (woods.has(c) && toPale[i] < 3 ? C.dark : undefined));

  // Glades that nobody can reach become what lies around them.
  const covered = reach();
  const seen = new Uint8Array(SIZE);
  each((start) => {
    if (seen[start] || covered[start] || blocks.has(g[start]) || town[start] || !mine[start]) return;
    const tiles = [start];
    seen[start] = 1;
    for (let k = 0; k < tiles.length; k++) for (const j of beside(tiles[k])) if (!seen[j] && !covered[j] && !blocks.has(g[j])) (seen[j] = 1), tiles.push(j);
    if (tiles.length > 1500 || tiles.some((i) => isPoint[i])) return;
    const color = most(count(tiles.flatMap(beside).filter((j) => hard.has(g[j]))));
    if (color !== undefined) recolor(tiles, color);
  });
  // The foot of the wall of the archers is bare rock where it meets the green.
  const toGreen = toKind(new Set([C.dark, C.grass, MEADOW, PINE, C.forest]), 6);
  each((i) => {
    if (mine[i] && g[i] === C.snowMt && toGreen[i] < 4) g[i] = C.rock;
  });
  for (const tiles of patches()) if (tiles.length < 90 && (woods.has(g[tiles[0]]) || g[tiles[0]] === SNOW_PINE)) recolor(tiles, C.dark);

  // 6. Every special point stands in the land around it, and can still be reached.
  for (const i of points) if (mine[i]) g[i] = most(count(beside(i)));
  const after = reach();
  for (const i of points) if (before[i] && !after[i]) throw new Error(`the special point at ${xOf(i)}, ${yOf(i)} is closed off`);
  const total = (color) => mine.reduce((n, own, i) => n + (own && g[i] === color ? 1 : 0), 0);
  console.log("town land: grass", total(C.grass), "dark grass", total(C.dark), "forest", total(C.forest), "birch", total(BIRCH), "tundra", total(TUNDRA));
  for (let i = 0; i < SIZE; i++) if (!isPoint[i]) map[i] = g[i];
  return g;
}

module.exports = { addTownLand };
