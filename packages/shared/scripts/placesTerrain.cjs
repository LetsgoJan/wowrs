/*
 * The ground of the points of interest (see "Places" in docs/DESIGN.md), last of all scripts that draw the town map: walls of masonry,
 * floors of flagstones, ploughed fields, clearings and paths. What stands on it is in src/sceneryPlaces.ts, so shapes of tiles that were
 * huts, ships, statues, bones and lone trees before go. Every step is [what it does, ...]; places are in tiles from the middle of the
 * point of interest. Special points keep their place, and stay within reach.
 */
const { BLOCKING_TERRAINS, MAP_LEGEND, TERRAINS } = require("../src/map.ts");
const { soft, reachOf, withoutPoints } = require("./landTools.cjs");

const COLOR = Object.fromEntries(MAP_LEGEND.filter((l) => TERRAINS.includes(l.item)).map((l) => [l.item, parseInt(l.color.slice(1), 16)]));
const NAME = new Map(Object.entries(COLOR).map(([name, color]) => [color, name]));
const BLOCKS = new Set([...BLOCKING_TERRAINS].map((t) => COLOR[t]));
const BUILT = new Set(["pier", "gate", "woodenWall", "house", "door", "ship", "masonry", "flagstones", "ploughedField"]);

/** These kinds of land in a box become the nearest other land around them that a ball can walk on. */
const clear = (kinds, l, t, r, b) => ["clear", kinds.split(" "), l, t, r, b];
/** The same, but the land around may also be water. */
const sink = (kinds, l, t, r, b) => ["sink", kinds.split(" "), l, t, r, b];
/** One kind of land in a box becomes another. */
const swap = (from, to, l, t, r, b) => ["swap", from.split(" "), to, l, t, r, b];
/** A rough patch around (x, y); only over these kinds of land, or over all that is not built or water. */
const patch = (kind, x, y, rx, ry, over = "") => ["patch", kind, x, y, rx, ry, over ? over.split(" ") : null];
/** A path with this half width through these points; `over` as for a patch. */
const path = (kind, half, points, over = "") => ["path", kind, half, points, over ? over.split(" ") : null];
/** A straight box, for what people built. */
const box = (kind, l, t, r, b) => ["box", kind, l, t, r, b];

/** The points of interest: its middle (tiles) and what happens there, in this order. */
const PLACES = [
  // The Driftmoor Coast.

  ["Pirate outpost", 1845, 1185, [sink("ship", 50, 8, 82, 20)]],
  ["Lighthouse", 1928, 455, [clear("stone", -20, -20, 20, 14), path("flagstones", 2, [[0, 6], [-1, 10], [-4, 13], [-9, 14]], "shingle"), patch("flagstones", 0, -1, 9, 8, "shingle")]],
  ["Windmill farm", 1800, 455, [
    clear("house", -11, -22, 4, -8), clear("ground woodenWall", -34, 4, 30, 32),
    box("ploughedField", -32, 7, -9, 18), box("ploughedField", 3, 9, 26, 20),
  ]],
  ["Whale bones", 1855, 655, [clear("stone rock", -32, -16, 26, 16)]],
  ["Stone circle", 1720, 575, [clear("rock stone darkGrass grass", -21, -22, 16, 23), patch("flagstones", 0, 0, 6, 5)]],
  ["Sunken harbour", 1785, 745, [
    sink("ship", 16, -8, 38, 2), clear("water shallowWater", -3, -8, 8, 5),
    sink("pier", 9, -13, 11, -8), sink("pier", 21, -13, 23, -8), sink("pier", 31, -13, 36, -8), sink("pier", 9, 7, 11, 12), sink("pier", 20, 7, 30, 12),
    patch("flagstones", -7, -2, 5, 14, "sand dune"),
  ]],
  ["Tide pools", 1893, 890, [
    patch("shingle", -4, -11, 10, 7), patch("shingle", 5, -3, 10, 7), patch("shingle", -3, 6, 11, 7), patch("shingle", 4, 14, 10, 6),
  ]],
  ["Old inn", 1690, 840, [
    swap("woodenWall", "forest", -24, 10, 30, 24),
    patch("darkGrass", 2, 1, 27, 20, "forest"), path("darkGrass", 7, [[14, 5], [26, 9], [38, 12], [50, 13], [65, 11]], "forest"),
    patch("grass", 2, 1, 20, 14, "darkGrass forest"), path("ground", 2.7, [[12, 4], [26, 9], [38, 12], [50, 13], [66, 11]]),
    clear("forest", -17, -14, 24, 14),
  ]],
  ["Gallows tree", 1665, 1000, [
    clear("forest stone", -14, -13, 14, 14),
    patch("heath", -11, -9, 6, 5, "darkGrass"), patch("heath", 11, 9, 7, 5, "darkGrass"), patch("heath", 11, -8, 5, 3, "darkGrass"), patch("heath", -9, 12, 7, 4, "darkGrass"),
  ]],
  ["Net mender", 100, 1018, [clear("darkGrass grass", -20, -25, -8, -9), sink("ship", 8, 8, 12, 17), box("pier", 5, -7, 8, 17)]],
  ["Castaway island", 500, 1165, [clear("forest house stone", -10, -20, 12, 12)]],
  ["Treasure island", 160, 1160, [clear("forest ground", -12, -12, 14, 12)]],
  ["Broken galleon", 455, 1062, [sink("ship pier", -28, -9, 27, 15)]],
  // Eldergrove.
  ["Lumber camp", 560, 900, [clear("woodenWall forest", -20, 6, -4, 16), clear("ground", -19, -1, -15, 6), clear("darkGrass", -16, -21, 3, -12)]],
  ["Ruin", 1040, 662, [swap("rock", "masonry", -11, -20, 28, 14), swap("stone", "flagstones", -22, -22, 28, 16)]],
  ["Mushroom hollow", 455, 655, [
    clear("forest lightGrass", -19, -12, -5, 1), clear("forest lightGrass", 3, -13, 17, 1), clear("forest lightGrass", -18, 3, 6, 15), clear("forest lightGrass", 9, 0, 21, 10),
    patch("moss", -11, -5, 8, 6, "darkGrass"), patch("moss", 9, -6, 8, 6, "darkGrass"), patch("moss", -6, 9, 11, 6, "darkGrass"), patch("moss", 16, 4, 7, 6, "darkGrass"),
  ]],
  ["Fallen giant", 985, 835, [clear("woodenWall", -28, -12, 28, 12), patch("darkGrass", -21, -5, 10, 8, "moss grass")]],
  ["Webwood", 700, 860, [
    clear("forest", -7, -26, 6, -13), clear("forest", 5, -15, 20, -3), clear("forest", -28, -8, -13, 9), clear("forest", 6, -5, 25, 15), clear("forest", -17, 5, 12, 22), clear("ground", -10, -10, 9, 8),
  ]],
  ["Moonwell", 905, 700, [clear("water shallowWater", -10, -10, 10, 9), clear("rock", 3, -14, 20, 14), clear("rock", -17, 0, -8, 14), patch("flagstones", 1, 0, 11, 10, "grass darkGrass")]],
  ["Seat of the guardian", 955, 960, [clear("rock stone lightGrass", -24, -22, 25, 22), patch("moss", 0, -2, 13, 11, "grass")]],
  ["Forgotten graves", 1262, 935, [clear("rock stone", -21, -20, 17, 14), path("flagstones", 1.4, [[2, -9], [1, -3], [4, 5], [2, 13], [4, 21]], "darkGrass")]],
  ["Goblin village", 1290, 770, [clear("house door woodenWall", -36, -28, 38, 26), clear("forest", -30, 6, -21, 20), clear("forest", -17, 18, -1, 31)]],
  ["Boar wallow", 420, 1010, [clear("water shallowWater", -14, -7, 13, 13), clear("darkGrass", -30, 11, -8, 20)]],
  ["Scorched grove", 775, 745, [clear("woodenWall", -3, -14, 16, 12), swap("ground", "ashGround", -30, -18, 24, 18), patch("cinderField", 0, 0, 12, 8, "ashGround")]],
  ["Treehouses", 1235, 1030, [clear("pier house door forest", -26, -25, 23, 14), patch("darkGrass", -25, -3, 6, 9, "fernField grass")]],
  // The Rocky Shore.
  ["Smugglers' cave", 1712, 1185, [
    clear("rock woodenWall darkGrass", -8, -17, 21, 16),
    path("layeredRock", 2.4, [[7, -13], [12, -13], [16, -9], [18, -2], [17, 5], [12, 11], [5, 12], [0, 9]]),
  ]],
  ["Old watchtower", 1530, 985, [clear("rock", -16, -10, -3, 2), clear("rock forest", -8, 6, 11, 14), patch("flagstones", -8, 13, 10, 7, "stone")]],
  ["Sirens' rock", 1340, 1165, [sink("ship", -26, 4, 28, 18), clear("rock", -20, -2, 20, 18), clear("darkGrass sand", -28, -21, -4, 9), patch("sand", -15, -3, 10, 13, "stone"), patch("sand", 1, 3, 9, 5, "stone"), patch("shallowWater", -16, -12, 6, 4), patch("water", -16, -12, 4, 3, "shallowWater")]],
  ["Grey gull", 1578, 1068, [sink("ship pier", -28, -8, 18, 19), patch("sand", -4, 4, 9, 5, "stone"), patch("shallowWater", -3, 11, 7, 7, "water stone")]],
  // The Delta Marsh.
  ["Stilt village", 985, 1085, [swap("house door", "pier", -26, -18, 28, 14), box("pier", -8, -4, 10, 12)]],
  ["Sunken temple", 905, 1145, [
    swap("rock water shallowWater stone", "flagstones", -14, -11, 15, 12), swap("stone", "flagstones", -20, -15, 21, 16), box("water", -4, -4, 4, 3),
    patch("shallowWater", -17, -12, 7, 4, "flagstones"), patch("shallowWater", 18, 11, 6, 6, "flagstones"), patch("shallowWater", -18, 13, 7, 4, "flagstones"), patch("shallowWater", 19, -10, 4, 6, "flagstones"),
  ]],
  ["Crocodile bank", 1165, 1120, [clear("stone", -12, -10, 14, 12)]],
  ["Kraken's deep", 1075, 1195, [sink("rock pier", -18, -18, 24, 18)]],
  // The Great Plain.
  ["Lone oak", 75, 560, [clear("forest ground", -16, -11, 9, 10)]],
  ["Sleeping stones", 205, 905, [clear("rock", -21, -10, 22, 10)]],
  ["Nomad camp", 250, 800, [clear("house door woodenWall", -26, -20, 42, 20)]],
  // Burnt strips that stop a fire, on the side of the Fire Lands.
  ["Firebreak", 86, 497, [
    path("ground", 2.4, [[-18, 6], [-12, 3], [-5, 1], [0, 0]]), patch("ground", 1, -1, 11, 8, "drySteppe"),
    path("ashGround", 1.8, [[4, -26], [15, -19], [22, -8], [24, 5], [18, 17], [9, 23]], "drySteppe"), path("ashGround", 1.6, [[21, -28], [30, -17], [34, -3], [32, 11], [26, 21]], "drySteppe"),
  ]],
  // Stonecrown.
  ["Abandoned mine", 1052, 310, [swap("pier woodenWall", "ground", -30, -13, 20, 12)]],
  ["Mountain lake", 1380, 237, [box("pier", 8, 13, 10, 26)]],
  ["Pass gate", 985, 515, [
    clear("rock", -14, -22, 10, -7), clear("rock", -3, -8, 15, 8),
    box("masonry", -19, -4, -11, 0), box("masonry", -4, -4, 2, 0), box("masonry", 1, -8, 11, 2), box("flagstones", 4, -5, 8, -1), box("masonry", 27, -9, 37, 1), box("flagstones", 30, -6, 34, -2),
  ]],
  ["Hall of the mountain king", 860, 447, [
    clear("rock house", -15, -14, 16, 0), clear("rock", -15, 11, 16, 26), swap("rock", "masonry", -22, -12, -15, 5), swap("rock", "masonry", 17, -16, 22, 5), swap("rock", "masonry", -17, 0, 20, 5),
    swap("stone", "flagstones", -19, -16, 18, 5), path("flagstones", 3.4, [[0, 4], [0, 14], [1, 27]], "stone"),
  ]],
  ["Thunder peak", 850, 110, [clear("ground woodenWall", -12, -10, 12, 11), clear("rock", -26, -10, -14, 8), clear("rock", 5, -18, 14, -9), clear("rock", 16, -12, 25, 8), clear("rock", 10, 8, 17, 16)]],
  // Frostpeak.
  ["City gate", 970, 30, [swap("rock", "masonry", -58, -14, 56, 4)]],
  ["Fortress", 1520, 163, [
    // A wide yard, and around it walls with four towers and two gates; the keep stands at the back.
    swap("rock stone snowyMountain snowyGround snow snowyPineWood tundra grass", "flagstones", -35, -27, 35, 27),
    box("masonry", -37, -29, -5, -26), box("masonry", 5, -29, 37, -26), box("masonry", -37, 26, -5, 29), box("masonry", 5, 26, 37, 29), box("masonry", -37, -29, -34, 29), box("masonry", 34, -29, 37, 29),
    box("masonry", -41, -33, -31, -23), box("masonry", 31, -33, 41, -23), box("masonry", -41, 23, -31, 33), box("masonry", 31, 23, 41, 33),
    box("masonry", -11, -31, -5, -24), box("masonry", 5, -31, 11, -24), box("masonry", -11, 24, -5, 31), box("masonry", 5, 24, 11, 31),
    ...[[-36, -28], [36, -28], [-36, 28], [36, 28]].map(([x, y]) => box("flagstones", x - 2, y - 2, x + 2, y + 2)),
    box("masonry", -16, -17, 16, -15), box("masonry", -16, -17, -14, 4), box("masonry", 14, -17, 16, 4), box("masonry", -16, 2, -4, 4), box("masonry", 4, 2, 16, 4),
  ]],
  ["Black pond", 1545, 108, [patch("frozenLake", 1, 0, 14, 9, "snowyGround snow"), path("stone", 1.6, [[-20, 0], [-18, 0], [-15, 0]], "snowyGround snow")]],
  ["Glacier", 1110, 115, [patch("icefall", 61, 17, 13, 12, "frozenLake snow snowyGround")]],
  ["Crystal cave", 1225, 45, [clear("rock snowyMountain", -12, -10, -3, -2), clear("rock snowyMountain", 4, -10, 10, -3), clear("rock snowyMountain", -9, 2, 0, 9), clear("rock snowyMountain", 4, 3, 9, 9)]],
  ["Mammoth graveyard", 1690, 55, [clear("rock stone snowyMountain", -31, -15, 26, 7)]],
  ["Giant's throne", 1895, 220, [clear("rock stone", -10, -13, 10, 3)]],
  ["Hot spring", 1290, 232, [clear("water shallowWater", -18, -10, 13, 12), clear("rock", -18, -15, 21, 14), patch("shallowWater", 0, 0, 14, 12), patch("water", -1, 0, 9, 7, "shallowWater")]],
  ["Archers' lookout", 1545, 515, [clear("house door woodenWall", -15, -14, 19, 17)]],
  // The Fire Lands and the Lava Lands.
  ["Obsidian spires", 165, 300, [clear("rock", -26, -18, 25, 19)]],

  ["Old forge", 599, 355, [swap("rock", "masonry", -30, -20, 11, 9), swap("stone house door", "flagstones", -28, -18, 10, 9)]],
  ["Dragon bones", 60, 255, [clear("stone rock", -34, -12, 32, 12)]],
  ["Phoenix' nest", 715, 235, [clear("rock woodenWall", -27, -21, 29, 17)]],
  ["Burnt village", 690, 600, [swap("rock", "masonry", -31, -23, 30, 23), swap("ground", "ashGround", -31, -23, 30, 23)]],
  ["Titans' arena", 525, 232, [clear("rock", -32, -24, 39, 24), swap("stone", "flagstones", -34, -25, 40, 28)]],
  ["Sleeping colossus", 365, 190, [clear("rock stone lava", -20, -14, 21, 17)]],
  ["Obsidian altar", 425, 18, [clear("rock house stone", -10, -8, 11, 9)]],
  // Driftmoor.
  ["The square", 1449, 620, [swap("stone", "flagstones", -20, -26, 21, 13)]],
  ["Witch's hut", 750, 985, [clear("house forest door", -7, -11, 10, 1), clear("lightGrass", 9, -8, 20, 9), patch("darkGrass", 15, 6, 10, 13, "fernField")]],
];

function addPlaces({ g: map, sketch, W, H }) {
  const SIZE = W * H;
  const { g, points } = withoutPoints(map, new Set(NAME.keys()), W);
  const before = reachOf(g, BLOCKS, W, H);
  const beside = (i) => [i - 1, i + 1, i - W, i + W].filter((j) => j >= 0 && j < SIZE && Math.abs((j % W) - (i % W)) < 2);
  const of = (kind) => {
    if (COLOR[kind] === undefined) throw new Error(`no land called ${kind}`);
    return COLOR[kind];
  };
  const inside = (cx, cy, l, t, r, b) => {
    const tiles = [];
    for (let y = cy + t; y <= cy + b; y++) for (let x = cx + l; x <= cx + r; x++) if (x >= 0 && y >= 0 && x < W && y < H) tiles.push(y * W + x);
    return tiles;
  };
  /** Gives every tile the most common land beside it, from the edge inwards. */
  const giveBack = (tiles, kinds, orWater) => {
    const open = new Set(tiles);
    let orBuilt = false; // only when there is nothing else around it
    while (open.size > 0) {
      const found = [];
      for (const i of open) {
        const count = new Map();
        for (const j of beside(i)) {
          const name = NAME.get(g[j]);
          if (open.has(j) || kinds.includes(name) || (!orBuilt && (BUILT.has(name) || name === "ground"))) continue;
          if (!(orWater && (name === "water" || name === "shallowWater")) && (BLOCKS.has(g[j]) || name === "shallowWater")) continue;
          count.set(g[j], (count.get(g[j]) ?? 0) + 1);
        }
        const best = [...count].sort((a, b) => b[1] - a[1])[0];
        if (best) found.push([i, best[0]]);
      }
      if (found.length === 0 && !orBuilt) {
        orBuilt = true;
        continue;
      }
      if (found.length === 0) throw new Error(`no land around ${[...open][0] % W}, ${Math.floor([...open][0] / W)}`);
      for (const [i, color] of found) (g[i] = color), open.delete(i);
    }
  };
  /** May this step paint over this land? */
  const paints = (i, over) => {
    const name = NAME.get(g[i]);
    return over ? over.includes(name) : !BUILT.has(name) && name !== "water" && name !== "shallowWater" && name !== "lava" && name !== "ground";
  };
  for (const [name, cx, cy, steps] of PLACES) {
    for (const [what, ...step] of steps) {
      if (what === "clear" || what === "sink") {
        const [kinds, ...edges] = step;
        kinds.forEach(of);
        giveBack(inside(cx, cy, ...edges).filter((i) => kinds.includes(NAME.get(g[i]))), kinds, what === "sink");
      } else if (what === "swap") {
        const [from, to, ...edges] = step;
        for (const i of inside(cx, cy, ...edges)) if (from.includes(NAME.get(g[i]))) g[i] = of(to);
      } else if (what === "box") {
        for (const i of inside(cx, cy, ...step.slice(1))) g[i] = of(step[0]);
      } else if (what === "patch") {
        const [kind, x, y, rx, ry, over] = step;
        for (const i of inside(cx, cy, x - rx - 5, y - ry - 5, x + rx + 5, y + ry + 5)) {
          const [u, v] = [(i % W) - cx - x, Math.floor(i / W) - cy - y];
          const rough = soft(i % W, Math.floor(i / W), 9, 1500) * 0.42 + soft(i % W, Math.floor(i / W), 4, 1510) * 0.16;
          if (Math.hypot(u / rx, v / ry) + rough < 0.96 && paints(i, over)) g[i] = of(kind);
        }
      } else if (what === "path") {
        const [kind, half, line, over] = step;
        const near = new Map();
        const smooth = smoothLine(line);
        for (const [x, y] of smooth) {
          for (const i of inside(Math.round(cx + x), Math.round(cy + y), -Math.ceil(half + 2), -Math.ceil(half + 2), Math.ceil(half + 2), Math.ceil(half + 2))) {
            const far = Math.hypot((i % W) - cx - x, Math.floor(i / W) - cy - y);
            if (far < (near.get(i) ?? Infinity)) near.set(i, far);
          }
        }
        for (const [i, far] of near) if (far < half + soft(i % W, Math.floor(i / W), 7, 1520) * Math.min(0.9, half * 0.35) && paints(i, over)) g[i] = of(kind);
      } else throw new Error(`${name}: ${what}?`);
    }
  }
  // No spikes on the roads and the yards that these steps changed.
  for (const [, cx, cy, steps] of PLACES) {
    if (!steps.some((s) => s.includes("ground"))) continue;
    const spikes = () => inside(cx, cy, -36, -30, 40, 30).filter((i) => NAME.get(g[i]) === "ground" && i > W && i < SIZE - W && [-W - 1, -W, -W + 1, -1, 0, 1, W - 1, W, W + 1].filter((d) => ["ground", "stone", "pier"].includes(NAME.get(g[i + d]))).length < 4);
    for (let found = spikes(); found.length > 0; found = spikes()) giveBack(found, ["ground"], false);
  }
  const after = reachOf(g, BLOCKS, W, H);
  for (const i of points) if (before[i] && !after[i]) throw new Error(`the special point at ${i % W}, ${Math.floor(i / W)} is closed off`);
  const isPoint = new Set(points);
  let changed = 0;
  for (let i = 0; i < SIZE; i++) {
    if (!isPoint.has(i) && map[i] !== g[i]) (map[i] = g[i]), changed++;
    if (sketch) sketch[i] = g[i];
  }
  console.log("places laid out:", changed, "tiles");
}

/** The points of a smooth line through these points, close to each other. */
function smoothLine(points) {
  const at = (k) => points[Math.max(0, Math.min(points.length - 1, k))];
  const line = [];
  for (let k = 1; k < points.length; k++) {
    for (let u = 0; u <= 1; u += 0.02) {
      const [p, q, r, s] = [at(k - 2), at(k - 1), at(k), at(k + 1)];
      line.push([0, 1].map((a) => 0.5 * (2 * q[a] + (r[a] - p[a]) * u + (2 * p[a] - 5 * q[a] + 4 * r[a] - s[a]) * u * u + (3 * q[a] - p[a] - 3 * r[a] + s[a]) * u * u * u)));
    }
  }
  return line;
}

module.exports = { addPlaces, PLACES };
