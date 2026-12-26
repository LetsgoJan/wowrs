/*
 * Lays out the land of the Driftmoor Coast (see Driftmoor Coast in docs/DESIGN.md). It is the last step of drawTown.cjs, when the
 * creatures have their places: a special point keeps its pixel, and takes the terrain around it. Roads, buildings, water and
 * mountains stay as they are; the land between them is laid out anew, in big areas that go over into each other in a fixed order:
 * - from the sea: shallow water, sand or shingle, dunes, light grass, grass;
 * - dark grass lies between grass and forest, heath, salt marsh or stone;
 * - stone lies between heath and mountains or snow.
 * A cliff or a forest blocks, so it stays away from the special points, and never closes one off.
 */
const { zoneAt } = require("../src/zones.ts");

const DUNE = 0xd9b85c;
const SHINGLE = 0xa39c92;
const CHALK = 0xf4f0e4;
const HEATH = 0x96628f;
const BOG = 0x3a2d22;
const MUD = 0x85745e;
const MARSH = 0x8b8f5a;
const GRAIN = 0xe2ba50;

/** The part of the map where the beaches, dunes and cliffs are (tiles). */
const [LEFT, TOP, RIGHT, BOTTOM] = [1740, 385, 1960, 1130];
/** Shingle: [middle x, y, half width, half height] of rough patches. */
const SHINGLE_AT = [[1925, 455, 46, 50], [1897, 588, 22, 22], [1906, 1060, 28, 44], [1902, 846, 12, 11]];
/** Between which rows the land drops to the beach in a cliff, with ways down between them; and from which column on. */
const CLIFFS = [[496, 541, 1840], [554, 592, 1840], [1028, 1049, 1862], [1060, 1088, 1862]];
/** The fishing village and its beach stay as they are: the sea attacks there in the quest Forty Paces. [middle x, y, half width, half height] */
const VILLAGE = [1838, 972, 58, 52];
/** The big areas: [middle x, y, half width, half height] of rough patches. The first two heaths lie below the mountains and the snow, the third is the moor. */
const HEATHS = [[1676, 462, 42, 86], [1800, 372, 62, 24], [1722, 1002, 84, 66]];
const MOOR = HEATHS[2];
/** Here the heath of the moor also grows on the stone of the Rocky Shore. */
const MOOR_ON_STONE = [1694, 1006, 50, 50];
/** Bog lies on the moor around its ponds, and in these places. */
const BOG_AT = [[1716, 948, 17, 10], [1768, 1018, 12, 17], [1690, 1040, 12, 9]];
/** The pine wood on the slope, the old wood by the inn and the wood of the woodcutter. */
const WOODS = [[1640, 585, 30, 58], [1655, 850, 62, 78], [1600, 690, 38, 34]];
const GROVES = [[1776, 648, 22, 15], [1840, 578, 34, 17], [1800, 528, 14, 24], [1784, 884, 15, 26], [1822, 1010, 34, 10], [1704, 735, 20, 34], [1690, 700, 34, 14]];
const ISLAND_GROVES = [[1833, 1184, 9, 10], [1868, 1182, 10, 7], [1850, 1204, 10, 6], [1812, 1176, 5, 5]];
/** Light grass: around the windmill farm, the stone circle and the fishing village. */
const MEADOWS = [[1812, 452, 62, 52], [1722, 585, 50, 46], [1828, 972, 52, 58]];
/** The mudflat in the bay of the sunken harbour, and the salt marsh between it and the coast road. */
const MUD_AT = [1832, 808, 42, 56];
const MARSH_AT = [1806, 792, 42, 54];
/** The fields of the windmill farm and the fishing village: [middle x, y, half length, half width]. People made them, so they have straight edges, all along the same lines. */
const FIELDS = [[1845, 447, 12, 13], [1849, 478, 12, 9], [1853, 503, 12, 8], [1821, 1036, 13, 7], [1850, 1043, 9, 9]];
const FIELD_ANGLE = 0.2;
/** The headland of the lighthouse: all shingle and stone. [middle x, y, radius of its beach, radius of the land] */
const LIGHTHOUSE = [1922, 457, 34, 26];
/** Places that keep their tiles: the whale bones, the stone circle, the gallows tree and two lairs. [middle x, y, radius] */
const PLACES = [[1857, 655, 21.5], [1721, 575, 22], [1664, 1000, 13], [1637, 473, 14], [1713, 943, 10]];
/** The snow of Frostpeak just north of the coast: [left, top, right, bottom]. */
const SNOW_EDGE = [1722, 285, 1850, 385];
/** From this row on lies the island with the pirate outpost. */
const ISLAND_TOP = 1130;
/** A patch of land smaller than this is a scrap (tiles): it goes, unless a bigger patch of the same kind lies next to it. */
const SCRAP = 160;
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

/** The same noise in other places and a bit lower, for the big areas. */
const soft = (x, y, size, s) => noise(x, y, size, s + 7000) / 1.6;

/** Is the tile in this rough patch? The noise bends its shape and makes its edge ragged. */
const inPatch = (x, y, [cx, cy, a, b], s, rough = 0.35, bend = 22) => {
  const u = x + soft(x, y, 52, s) * bend * 1.7;
  const v = y + soft(x, y, 52, s + 1) * bend * 1.7;
  return Math.hypot((u - cx) / a, (v - cy) / b) + soft(x, y, 18, s + 2) * rough < 1;
};
const inPlace = (x, y) => PLACES.some(([cx, cy, r]) => Math.hypot(x - cx, y - cy) < r);
/** The starting zone and the forest around it: they stay as they are, only the edge of the forest becomes softer. */
const inStart = (x, y) => x < 1662 && y > 780;
/** The land is laid out from this column on. */
const WEST = 1400;

let zoneSteps = null;

function addCoast({ g, W, H, C }) {
  const green = new Set([C.grass, C.light, C.dark]);
  const terrains = new Set([...Object.values(C), DUNE, SHINGLE, CHALK, HEATH, BOG, MUD, MARSH, GRAIN]);
  const land = (c) => green.has(c) || c === C.forest;
  /** Steps to the nearest tile for which the test holds, up to 60. */
  const stepsTo = (test) => {
    const steps = new Uint8Array(W * H).fill(255);
    let line = [];
    for (let y = 0; y < H; y++) for (let x = WEST; x < W; x++) if (test(g[y * W + x], y * W + x, x, y)) (steps[y * W + x] = 0), line.push(y * W + x);
    for (let n = 1; n <= 60 && line.length; n++) {
      const next = [];
      for (const i of line) for (const j of [i - 1, i + 1, i - W, i + W]) if (j >= 0 && j < W * H && j % W >= WEST && steps[j] === 255) (steps[j] = n), next.push(j);
      line = next;
    }
    return steps;
  };
  zoneSteps ??= stepsTo((c, i, x, y) => zoneAt("town", x * 10 + 5, y * 10 + 5)?.name === "Driftmoor Coast");
  /** Gives every tile of the zone, and a ragged edge around it, the color that the function returns (nothing: it stays). */
  const paint = (colorOf) => {
    for (let y = 0; y < H; y++) {
      for (let x = WEST; x < W; x++) {
        const i = y * W + x;
        if (zoneSteps[i] > 30 || zoneSteps[i] > (y < ISLAND_TOP && x > 1560 ? 14 + soft(x, y, 30, 60) * 16 : 4)) continue;
        const color = colorOf(g[i], x, y, i);
        if (color !== undefined) g[i] = color;
      }
    }
  };
  /** Calls the function for every patch of one color in the zone. */
  const patches = (kinds, use) => {
    const seen = new Uint8Array(W * H);
    for (let start = 0; start < W * H; start++) {
      if (seen[start] || zoneSteps[start] > 14 || !kinds.has(g[start])) continue;
      const tiles = [start];
      seen[start] = 1;
      for (let k = 0; k < tiles.length; k++) for (const j of [tiles[k] - 1, tiles[k] + 1, tiles[k] - W, tiles[k] + W]) if (j >= 0 && j < W * H && !seen[j] && g[j] === g[start]) (seen[j] = 1), tiles.push(j);
      use(tiles, g[start]);
    }
  };
  const toPoint = stepsTo((c) => !terrains.has(c));

  const WALK = new Set([...green, C.ground, C.stone, C.sand, C.shallow, C.pier, C.snow, C.snowGr, C.hot, C.superHot, C.ice, C.gate, DUNE, SHINGLE, HEATH, BOG, MUD, MARSH, GRAIN]);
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
  const pointsBefore = reach();

  // 1. A clean start: the land is grass, without the loose groves and rocks. The mountains stay.
  const big = new Uint8Array(W * H);
  patches(new Set([C.rock, C.stone, C.snowMt, C.snowGr]), (tiles) => tiles.length > 1500 && tiles.forEach((i) => (big[i] = 1)));
  paint((c, x, y, i) => {
    if (inStart(x, y) || inPlace(x, y)) return;
    const looseRock = (c === C.rock || c === C.stone) && ((!big[i] && y < 1060) || (x > 1800 && y > 800));
    if (land(c) || looseRock) return C.grass;
  });
  // The cold shore below the snow of Frostpeak has no sand and no grass.
  const toCold = stepsTo((c) => c === C.sand);
  paint((c, x, y, i) => {
    if (x > 1815 && c === C.sand && y < 372 + soft(x, y, 20, 61) * 18) return SHINGLE;
    if (x > 1840 && y < 366 && toCold[i] < 16 + soft(x, y, 22, 62) * 10 && (c === C.snowGr || land(c))) return C.stone;
  });

  // 2. The beaches, dunes and cliffs.
  const closed = addShore();
  const [lightX, lightY, lightBeach, lightLand] = LIGHTHOUSE;
  paint((c, x, y) => {
    const far = Math.hypot(x - lightX, y - lightY);
    if (far < lightBeach && c === DUNE) return SHINGLE;
    if (far < lightLand && land(c)) return C.stone;
  });

  // 3. The big areas.
  const toRoad = stepsTo((c) => c === C.ground);
  const toHouse = stepsTo((c) => c === C.house);
  const toWater = stepsTo((c) => c === C.water);
  const toMountain = stepsTo((c, i) => big[i] === 1 || c === C.snowGr || c === C.snowMt || c === C.snow);
  const toSnow = stepsTo((c) => c === C.snowGr || c === C.snowMt || c === C.snow);
  const beach = new Set([C.sand, SHINGLE, DUNE, CHALK, MUD]);
  let toBeach = stepsTo((c) => c !== CHALK && beach.has(c));
  paint((c, x, y, i) => {
    if (inPlace(x, y)) return;
    if ((c === C.stone || c === C.rock || c === C.dark) && y > 925 && y < 1058 && toRoad[i] > 5 && inPatch(x, y, MOOR_ON_STONE, 180, 0.5, 26)) return HEATH;
    const bay = y > 690 && y < 870 && x > 1792 + soft(x, y, 20, 52) * 8 && x < 1864 + soft(x, y, 16, 63) * 16;
    if (bay && [C.sand, C.shallow, DUNE].includes(c) && inPatch(x, y, MUD_AT, 53, 0.3) && (c !== C.shallow || toWater[i] > 1.5 + (soft(x, y, 13, 58) + 1) * 1.5)) return MUD;
    if (c === DUNE && y > 745 && inPatch(x, y, MARSH_AT, 55)) return MARSH;
    if (!land(c) || inStart(x, y)) return;
    if (y > ISLAND_TOP) {
      const grove = ISLAND_GROVES.some((p, k) => inPatch(x, y, p, 71 + k * 3, 0.5, 5)) && toPoint[i] > 4 && toHouse[i] > 2 && toRoad[i] > 2 && toBeach[i] > 6;
      return grove ? C.forest : toBeach[i] < 5 + soft(x, y, 14, 72) * 2 ? C.light : C.grass;
    }
    const cold = y < 364 + soft(x, y, 30, 80) * 22 && x > 1846 + soft(x, y, 26, 87) * 26;
    const foot = toMountain[i] < 5 + soft(x, y, 18, 81) * 4 && !(y > 925 && inPatch(x, y, MOOR, 136)) && !(y > 1040 && toRoad[i] < 9);
    if (cold || foot) return C.stone;
    if (inPatch(x, y, MARSH_AT, 55) && y > 745 + soft(x, y, 18, 59) * 6 && toRoad[i] > 7 + soft(x, y, 22, 56) * 4) return MARSH;
    const room = toPoint[i] > POINT_ROOM && toRoad[i] > 5 + soft(x, y, 17, 83) * 3 && toHouse[i] > 4 && toBeach[i] > 16 + soft(x, y, 20, 84) * 6;
    if (room && (WOODS.some((p, k) => inPatch(x, y, p, 90 + k * 3)) || GROVES.some((p, k) => inPatch(x, y, p, 110 + k * 3, 0.6, 20)))) return C.forest;
    const heath = HEATHS.some((p, k) => inPatch(x, y, p, 130 + k * 3) && (p !== MOOR || x < 1790)) || toSnow[i] < 20 + soft(x, y, 25, 85) * 8;
    if (heath) return toRoad[i] > 4 + soft(x, y, 20, 86) * 3 ? HEATH : C.dark;
    return MEADOWS.some((p, k) => inPatch(x, y, p, 150 + k * 3)) ? C.light : C.grass;
  });
  // Bog stays away from the roads: who follows one is not slowed.
  paint((c, x, y, i) => {
    if (c === HEATH && y > 900 && toRoad[i] > 8 && (toWater[i] < 8 + soft(x, y, 17, 45) * 7 || BOG_AT.some((p) => inPatch(x, y, p, 170, 0.4, 9)))) return BOG;
  });
  dryShallows();
  addFields();

  // 4. The transitions. First room for them: no forest or heath right behind the beach.
  toBeach = stepsTo((c) => beach.has(c));
  paint((c, x, y, i) => {
    if (c === C.forest && toBeach[i] < (y > ISLAND_TOP ? 5 : 9) && !inPlace(x, y)) return C.grass;
    if ((c === HEATH || c === BOG) && toBeach[i] < 9) return C.grass;
  });
  const dropScraps = () => {
    const natural = new Set([...green, C.forest, C.stone, C.rock, C.sand, DUNE, SHINGLE, CHALK, HEATH, BOG, MARSH, MUD]);
    const drop = [];
    patches(natural, (tiles, color) => {
      const [x, y] = [tiles[0] % W, Math.floor(tiles[0] / W)];
      if (tiles.length >= SCRAP || inPlace(x, y) || inStart(x, y)) return;
      const own = new Set(tiles);
      let near = 0;
      for (const i of tiles) for (let dy = -6; dy <= 6; dy += 2) for (let dx = -6; dx <= 6; dx += 2) if (g[i + dy * W + dx] === color && !own.has(i + dy * W + dx)) near++;
      if (near > tiles.length * 3 && tiles.length > 12) return;
      // It takes the color that surrounds it most, but never closes a way off as a cliff.
      const around = new Map();
      for (const i of tiles) for (const j of [i - 1, i + 1, i - W, i + W]) if (!own.has(j) && natural.has(g[j]) && g[j] !== CHALK && (g[j] !== C.forest || tiles.every((t) => toPoint[t] > 3))) around.set(g[j], (around.get(g[j]) ?? 0) + 1);
      const most = [...around].sort((a, b) => b[1] - a[1])[0];
      if (most) drop.push([tiles, most[0]]);
    });
    for (const [tiles, color] of drop) for (const i of tiles) g[i] = color;
  };
  for (let k = 0; k < 3; k++) dropScraps();
  addEdges();
  for (let k = 0; k < 3; k++) dropScraps();
  openWays();
  addEdges();
  addSnowEdge();

  // 5. Every special point that a ball could reach can still be reached, and what is closed off by trees becomes forest.
  const after = reach();
  let overgrown = 0;
  for (let i = 0; i < W * H; i++) {
    if (!pointsBefore[i] || after[i]) continue;
    if (!terrains.has(g[i])) throw new Error(`the special point at ${i % W}, ${Math.floor(i / W)} is closed off`);
    if (green.has(g[i])) (g[i] = C.forest), overgrown++;
  }
  if (overgrown > 800) throw new Error(`the forest closes off ${overgrown} tiles`);
  const count = (color) => g.reduce((n, c) => n + (c === color ? 1 : 0), 0);
  console.log("coast: dunes", count(DUNE), "shingle", count(SHINGLE), "chalk", count(CHALK), "closed off", closed, "overgrown", overgrown, "heath", count(HEATH), "bog", count(BOG), "mud", count(MUD), "marsh", count(MARSH), "grain", count(GRAIN));

  /** A way through the forest to every special point that it would close off. */
  function openWays() {
    let open = reach();
    for (let i = 0; i < W * H; i++) {
      if (terrains.has(g[i]) || !pointsBefore[i]) continue;
      if (open[i]) continue;
      const from = new Map([[i, i]]);
      const line = [i];
      let end = -1;
      for (let k = 0; k < line.length && end < 0; k++) {
        for (const j of [line[k] - 1, line[k] + 1, line[k] - W, line[k] + W]) {
          if (from.has(j) || !(land(g[j]) || walkable(j))) continue;
          from.set(j, line[k]);
          line.push(j);
          if (open[j]) end = j;
        }
      }
      for (let j = end; j >= 0 && j !== i; j = from.get(j)) {
        const wide = 3 + soft(j % W, Math.floor(j / W), 9, 192) * 2;
        for (let dy = -4; dy <= 4; dy++) for (let dx = -4; dx <= 4; dx++) if (Math.hypot(dx, dy) < wide && g[j + dy * W + dx] === C.forest) g[j + dy * W + dx] = C.dark;
      }
      open = reach();
    }
  }

  /** Light grass along the beach, dark grass along forest, heath, salt marsh and stone, and grass between those two. */
  function addEdges() {
    toBeach = stepsTo((c) => beach.has(c));
    const toForest = stepsTo((c) => c === C.forest);
    const toHeath = stepsTo((c) => c === HEATH || c === BOG);
    const toMarsh = stepsTo((c) => c === MARSH);
    const toStone = stepsTo((c, i, x, y) => (c === C.stone && !inPlace(x, y)) || (c === C.rock && big[i] === 1));
    paint((c, x, y, i) => {
      if (inPlace(x, y)) return;
      const n = soft(x, y, 16, 190);
      if (inStart(x, y)) return green.has(c) && y > 800 + n * 14 && toForest[i] < 3 + n * 2.5 ? C.dark : undefined;
      if (c === HEATH && toForest[i] < 4 + n * 3) return C.dark;
      if (!green.has(c)) return;
      if (y > ISLAND_TOP) return toForest[i] < 2.5 + n * 2 && toBeach[i] > 2 ? C.dark : undefined;
      const dark = toForest[i] < 4.5 + n * 4 || toHeath[i] < 5 + n * 5 || toMarsh[i] < 4.5 + n * 4 || toStone[i] < 6 + n * 4;
      if (dark && toBeach[i] > 3) return C.dark;
      if (toBeach[i] < 8 + n * 6) return C.light;
    });
    const toDark = stepsTo((c) => c === C.dark);
    paint((c, x, y, i) => (c === C.light && toDark[i] < 4 + soft(x, y, 14, 191) * 2 && toBeach[i] > 2 ? C.grass : undefined));
  }

  /** North of the zone: no grass or trees in the middle of the snow, and stone and dark grass between the snow and the grass. */
  function addSnowEdge() {
    const [left, top, right, bottom] = SNOW_EDGE;
    const toSnow = stepsTo((c) => c === C.snowGr || c === C.snowMt || c === C.snow);
    const seen = new Set();
    for (let y = top; y < bottom; y++) {
      for (let x = left; x < right; x++) {
        const start = y * W + x;
        if (g[start] === HEATH && toSnow[start] < 6 + soft(x, y, 14, 193) * 3) g[start] = C.stone;
        if (seen.has(start) || !land(g[start])) continue;
        const tiles = [start];
        seen.add(start);
        for (let k = 0; k < tiles.length; k++) for (const j of [tiles[k] - 1, tiles[k] + 1, tiles[k] - W, tiles[k] + W]) if (!seen.has(j) && land(g[j])) seen.add(j), tiles.push(j);
        if (tiles.length < 700 && tiles.some((i) => toSnow[i] === 1)) for (const i of tiles) g[i] = C.snowGr;
        else for (const i of tiles) {
          const [u, v] = [i % W, Math.floor(i / W)];
          if (u < left || u >= right || v < top || v >= bottom) continue;
          const n = soft(u, v, 14, 193);
          if (toSnow[i] < 5 + n * 4) g[i] = C.stone;
          else if (toSnow[i] < 10 + n * 6) g[i] = C.dark;
        }
      }
    }
  }

  /** Dunes behind the beach, shingle around the headlands and chalk cliffs above the beach. Returns how many tiles the cliffs closed off. */
  function addShore() {
    const toSand = stepsTo((c) => c === C.sand);
    const toRoad = stepsTo((c) => c === C.ground);
    const toGreen = stepsTo((c) => green.has(c));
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
    // What a cliff closes off becomes cliff too when it is small, and is a mistake when it is not.
    const after = reach();
    let shut = 0;
    for (let y = TOP; y < BOTTOM; y++) {
      for (let x = LEFT; x < RIGHT; x++) {
        const i = y * W + x;
        if (!before[i] || after[i] || !walkable(i)) continue;
        if (!terrains.has(g[i])) throw new Error(`a cliff closes off the special point at ${x}, ${y}`);
        if ([DUNE, SHINGLE, C.sand, ...green].includes(g[i])) (g[i] = CHALK), shut++;
      }
    }
    if (shut > 300) throw new Error(`the cliffs close off ${shut} tiles`);
    return shut;
  }

  /** Shallow water that the mud or the pier cuts off from the sea becomes mud too. */
  function dryShallows() {
    const sea = new Set();
    const todo = [];
    for (let y = 690; y < 870; y++) for (let x = 1750; x < 1890; x++) if (g[y * W + x] === C.water) todo.push(y * W + x);
    while (todo.length > 0) {
      const i = todo.pop();
      for (const j of [i - 1, i + 1, i - W, i + W]) if (g[j] === C.shallow && !sea.has(j)) sea.add(j), todo.push(j);
    }
    for (let y = 690; y < 870; y++) for (let x = 1750; x < 1890; x++) if (g[y * W + x] === C.shallow && !sea.has(y * W + x)) g[y * W + x] = MUD;
  }

  function addFields() {
    const [cos, sin] = [Math.cos(FIELD_ANGLE), Math.sin(FIELD_ANGLE)];
    for (const [cx, cy, a, b] of FIELDS) {
      for (let y = cy - 20; y <= cy + 20; y++) {
        for (let x = cx - 20; x <= cx + 20; x++) {
          const i = y * W + x;
          const [u, v] = [(x - cx) * cos + (y - cy) * sin, (y - cy) * cos - (x - cx) * sin];
          if ((land(g[i]) || g[i] === HEATH) && toRoad[i] > 2 && Math.abs(u) <= a && Math.abs(v) <= b) g[i] = GRAIN;
        }
      }
    }
  }
}

module.exports = { addCoast };
