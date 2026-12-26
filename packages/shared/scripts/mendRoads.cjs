/*
 * Mends the roads of the town map, after all scripts that lay out the land: each of them left the roads of before where they were, so
 * bits of old road stayed behind, roads got gaps and spurs, and some ran onto the ice. Works from top to bottom:
 * - bits of road that lead nowhere go (LOOSE_ENDS), and the land around them takes their place;
 * - the bends, crossings and gates that did not fit are drawn again (ROADS);
 * - a trail that ends in the wild fades out (FADING) and does not stop at once;
 * - then the edges of all roads outside the town lose their steps and spikes. Roads stay wide and narrow in turn.
 * Nothing else changes, and every special point keeps its place.
 */
const { BLOCKING_TERRAINS, MAP_LEGEND, TERRAINS } = require("../src/map.ts");
const { soft, reachOf, withoutPoints } = require("./landTools.cjs");

/** The color of every kind of land. */
const COLOR = Object.fromEntries(MAP_LEGEND.filter((l) => TERRAINS.includes(l.item)).map((l) => [l.item, parseInt(l.color.slice(1), 16)]));
const BLOCKS = new Set([...BLOCKING_TERRAINS].map((t) => COLOR[t]));
const SCREE = COLOR.screeSlope;
const [G, S] = [COLOR.ground, COLOR.stone];
/**
 * What goes: [what it is made of, left, top, right, bottom] (tiles). It becomes the nearest land that is not a road; with a sixth value
 * it becomes that color.
 */
const LOOSE_ENDS = [
  // Frostpeak and Stonecrown
  [G, 1729, 294, 1743, 324], // the coast road of before, north of the bend
  [S, 1684, 95, 1707, 104], // the road to the nest that the Dragon left
  [G, 1521, 426, 1531, 446], // on the ice of the frozen lake
  [S, 1198, 114, 1203, 125], // on the ice of the glacier
  [S, 1246, 244, 1305, 316], // the road to the bridge, as wide as a square in places
  [G, 1094, 296, 1108, 318], // the hook in front of the mine
  // the old path of stone along the north-east coast and the foot of the mountains, from nowhere to nowhere
  [S, 1750, 326, 1836, 374],
  [S, 1837, 280, 1959, 370, SCREE],
  [S, 1647, 408, 1692, 558, SCREE],
  [S, 1655, 584, 1673, 648, SCREE],
  // the Fire Lands: pieces that the lava, the ash and the rock cut off
  [G, 36, 212, 82, 249],
  [G, 697, 290, 728, 339],
  [G, 727, 568, 743, 593],
  [G, 766, 238, 784, 252],
  [G, 726, 698, 740, 719],
  // the Great Plain
  [G, 88, 781, 103, 797],
  [COLOR.grass, 86, 779, 101, 799], // the grass along it
  // around the town
  [G, 1453, 494, 1460, 502],
  [G, 1547, 615, 1551, 620],
  [G, 1118, 681, 1138, 694],
  [G, 1362, 728, 1376, 742],
  // Eldergrove
  [G, 1064, 861, 1086, 873],
  [G, 1376, 936, 1402, 962],
  [G, 1236, 996, 1274, 1013],
  [G, 1142, 986, 1168, 1032],
  [G, 860, 968, 884, 990],
  // the coast and the Rocky Shore
  [G, 1742, 668, 1753, 692],
  [G, 1734, 816, 1763, 860],
  [G, 1782, 1006, 1790, 1020],
  [S, 1541, 950, 1592, 982],
];
/** What is drawn: ground or stone, half the width, and the points it goes through. */
const ROADS = [
  [G, 3.5, [[1712, 302], [1722, 308], [1729, 320], [1731, 336]]], // the bend in the north
  [S, 2.7, [[1758, 141], [1769, 148], [1779, 154], [1789, 162]]], // the gap in the road through the snow
  [S, 2.6, [[1680, 104], [1694, 107], [1709, 110]]],
  [S, 2.8, [[1240, 245], [1250, 252], [1263, 256], [1272, 268], [1279, 281], [1289, 294], [1297, 303], [1304, 307]]], // from the crossing to the bridge
  [G, 2.2, [[1296, 360], [1298, 346], [1295, 333], [1296, 321], [1303, 310]]], // the trail along the forest lake begins at that road
  [G, 2, [[1400, 284], [1397, 276], [1392, 267], [1388, 259]]], // to the shore of the mountain lake
  [G, 2.1, [[1124, 297], [1113, 302], [1100, 306], [1084, 308], [1068, 308]]], // into the mine
  [G, 3.5, [[810, 254], [822, 261], [834, 270], [846, 282]]], // from the pass into the Fire Lands
  [G, 3, [[73, 544], [80, 549], [87, 556], [87, 564], [82, 572], [78, 581]]], // around the Lone Oak
  [G, 3.3, [[104, 772], [107, 788], [101, 804]]],
  [G, 3.3, [[1448, 508], [1448.5, 500], [1451, 493], [1458, 487]]], // the north gate
  [G, 3.2, [[1553, 611], [1559, 615], [1567, 622], [1580, 631]]], // the east gate
  [G, 3.6, [[1102, 664], [1112, 673], [1121, 681]]], // the crossing north of the river
  [G, 3.6, [[1085, 712], [1097, 697], [1108, 689], [1121, 681], [1135, 676], [1152, 669]]],
  [G, 1.8, [[1038, 686], [1046, 694], [1058, 697], [1070, 699], [1077, 706], [1085, 714]]], // the trail from the Ruin comes out on the road
  [G, 3.1, [[1354, 711], [1368, 728], [1381, 738], [1399, 744]]], // around the south-west of the wall
  [G, 3, [[1062, 846], [1072, 858], [1086, 864], [1102, 866]]],
  [G, 3.4, [[1435, 940], [1437, 955], [1443, 969], [1451, 980], [1463, 990]]],
  [G, 3, [[1368, 953], [1381, 952], [1393, 947], [1405, 942], [1415, 938]]],
  [G, 2.9, [[1222, 986], [1232, 994], [1242, 1002], [1254, 1006], [1267, 1006], [1277, 1002], [1290, 1000]]],
  [G, 2.4, [[1142, 967], [1146, 980], [1152, 994], [1159, 1003], [1163, 1013], [1157, 1024], [1155, 1036]]], // the trail to the bridge of the crocodiles
  [G, 1.9, [[1153, 1050], [1154, 1060], [1159, 1068]]],
  [G, 3.5, [[1737, 658], [1740, 674], [1743, 688], [1749, 703]]], // the crossing of the coast road and the road of the woodcutter
  [G, 3.5, [[1706, 697], [1720, 692], [1732, 686], [1741, 679]]],
  [G, 3.7, [[1739, 808], [1745, 824], [1749, 838], [1754, 851], [1762, 866]]],
];
/** Trails that end in the wild: half the width, and the points from where it is whole to where it is gone. */
const FADING = [
  [3.3, [[787, 246], [776, 244], [762, 247]]], // the hot floor of the Fire Lands
  [3, [[727, 724], [730, 712], [733, 697]]],
  [2.4, [[880, 962], [876, 972], [870, 985], [867, 996]]], // the woods of Eldergrove
  [1.9, [[1158, 1066], [1161, 1073], [1159, 1081]]], // the reeds at the river
];
/** The town, the villages and the mine, with straight paths: [left, top, right, bottom]. */
const VILLAGES = [[1360, 498, 1558, 698], [1796, 930, 1890, 1010], [1800, 1150, 1935, 1205], [530, 885, 580, 930], [925, 0, 1035, 34], [1022, 294, 1070, 322]];

/** Mends the roads in `map` and in `sketch`, the same land without the special points. */
function mendRoads({ g: map, sketch, W, H }) {
  const SIZE = W * H;
  const { g, points } = withoutPoints(map, new Set(Object.values(COLOR)), W);
  const at = (x, y) => y * W + x;
  const beside = (i) => [i - 1, i + 1, i - W, i + W].filter((j) => j >= 0 && j < SIZE && Math.abs((j % W) - (i % W)) < 2);
  const liquid = new Set([COLOR.water, COLOR.shallowWater, COLOR.lava, COLOR.frozenLake]);
  const built = new Set([COLOR.pier, COLOR.gate, COLOR.woodenWall, COLOR.house, COLOR.door, COLOR.ship]);
  const before = reachOf(g, BLOCKS, W, H);

  /** Gives these tiles the nearest color around them that a ball can walk on and that is no road. */
  const giveBack = (tiles, isRoad) => {
    const open = new Set(tiles);
    while (open.size > 0) {
      const found = [];
      for (const i of open) {
        const count = new Map();
        for (const j of beside(i)) if (!open.has(j) && !isRoad(g[j]) && !BLOCKS.has(g[j]) && !built.has(g[j]) && g[j] !== COLOR.shallowWater) count.set(g[j], (count.get(g[j]) ?? 0) + 1);
        const best = [...count].sort((a, b) => b[1] - a[1])[0];
        if (best) found.push([i, best[0]]);
      }
      if (found.length === 0) throw new Error(`no land around the road at ${[...open][0] % W}, ${Math.floor([...open][0] / W)}`);
      for (const [i, color] of found) (g[i] = color), open.delete(i);
    }
  };
  for (const [kind, left, top, right, bottom, color] of LOOSE_ENDS) {
    const tiles = [];
    for (let y = top; y <= bottom; y++) for (let x = left; x <= right; x++) if (g[at(x, y)] === kind) tiles.push(at(x, y));
    if (color !== undefined) for (const i of tiles) g[i] = color;
    else giveBack(tiles, (c) => c === G || c === kind);
  }

  /** Visits every tile near the line, with how far it is from it and how far along it (0 to 1). */
  const along = (line, reach, visit) => {
    const best = new Map();
    const smooth = smoothLine(line);
    smooth.forEach(([x, y], k) => {
      for (let v = Math.ceil(y - reach); v <= y + reach; v++) {
        for (let u = Math.ceil(x - reach); u <= x + reach; u++) {
          const far = Math.hypot(u - x, v - y);
          if (far <= reach && far < (best.get(at(u, v))?.[0] ?? Infinity)) best.set(at(u, v), [far, k / (smooth.length - 1)]);
        }
      }
    });
    for (const [i, [far, part]] of best) if (!liquid.has(g[i]) && !built.has(g[i])) visit(i, far, part);
  };
  const wide = (i) => soft(i % W, Math.floor(i / W), 13, 911) * 0.7;
  for (const [kind, half, line] of ROADS) along(line, half + 1, (i, far) => far < half + wide(i) && (g[i] = kind));

  smoothEdges();
  for (const [half, line] of FADING) {
    along(line, half + 1, (i, far, part) => {
      const whole = 0.5 + 0.8 * soft(i % W, Math.floor(i / W), 6, 921);
      if (far < half * (1 - part * 0.4) + wide(i) && whole > part * 1.1 - 0.25) g[i] = G;
    });
  }

  /** Spikes of the roads of ground go and notches fill up. */
  function smoothEdges() {
    const inVillage = (x, y) => VILLAGES.some(([left, top, right, bottom]) => x >= left && x <= right && y >= top && y <= bottom);
    const isRoad = (c) => c === G || c === COLOR.pier || c === COLOR.gate;
    // Only the long roads: not the floors of camps and lairs.
    const long = new Uint8Array(SIZE);
    for (let start = 0; start < SIZE; start++) {
      if (long[start] || g[start] !== G) continue;
      const tiles = new Set([start]);
      for (const i of tiles) for (const j of beside(i)) if (isRoad(g[j])) tiles.add(j);
      const xs = [...tiles].map((i) => i % W);
      const ys = [...tiles].map((i) => Math.floor(i / W));
      const size = Math.max(xs.reduce((a, b) => Math.max(a, b)) - xs.reduce((a, b) => Math.min(a, b)), ys.reduce((a, b) => Math.max(a, b)) - ys.reduce((a, b) => Math.min(a, b)));
      for (const i of tiles) long[i] = size > 80 ? 1 : 2;
    }
    for (let round = 0; round < 4; round++) {
      const [gone, filled] = [[], []];
      for (let y = 2; y < H - 2; y++) {
        for (let x = 2; x < W - 2; x++) {
          const i = at(x, y);
          if (inVillage(x, y) || liquid.has(g[i]) || built.has(g[i])) continue;
          let [near, onLong] = [0, false];
          for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) if (isRoad(g[i + b * W + a])) near++, (onLong ||= long[i + b * W + a] === 1);
          if (!onLong) continue;
          if (g[i] === G && near < 5) gone.push(i);
          else if (g[i] !== G && near > 5) filled.push(i);
        }
      }
      for (const i of filled) (g[i] = G), (long[i] = 1);
      giveBack(gone, (c) => c === G);
    }
  }

  const after = reachOf(g, BLOCKS, W, H);
  for (const i of points) if (before[i] && !after[i]) throw new Error(`the special point at ${i % W}, ${Math.floor(i / W)} is closed off`);
  const isPoint = new Set(points);
  let changed = 0;
  for (let i = 0; i < SIZE; i++) {
    if (!isPoint.has(i) && map[i] !== g[i]) (map[i] = g[i]), changed++;
    if (sketch) sketch[i] = g[i];
  }
  console.log("roads mended:", changed, "tiles");
}

/** The points of a smooth line through these points, close to each other. */
function smoothLine(points) {
  const at = (k) => points[Math.max(0, Math.min(points.length - 1, k))];
  const line = [];
  for (let k = 1; k < points.length; k++) {
    for (let u = 0; u <= 1; u += 0.02) {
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

module.exports = { mendRoads };
