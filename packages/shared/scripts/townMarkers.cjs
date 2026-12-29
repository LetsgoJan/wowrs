/*
 * Puts the special points (spawns, jobs, lamps, see MARKERS in src/map.ts) on the map that drawTown.cjs draws. What was on
 * the map before moves along with its place: the town, the quarry, the frozen lake and the woodcutter each went their
 * own way, and the rest of the land moved 980 tiles to the east. Then it gives every creature a place: one kind at every
 * lair and point of interest, and the others spread over the zones, away from the roads. Run it with tsx: it reads the
 * zones and the creatures of the game.
 */
const { readFileSync } = require("node:fs");
const { ZONES, insideOutline } = require("../src/zones.ts");
const { NPC_TYPES } = require("../src/npcs.ts");

const LEGEND = Object.fromEntries(
  [...readFileSync(`${__dirname}/../src/map.ts`, "utf8").matchAll(/item: "(\w+)", color: "#(\w+)"/g)].map((m) => [m[1], parseInt(m[2], 16)]),
);
const JOBS_AT = {
  // type: [the shift in tiles]
  oreRock: [732, -33], oreCart: [732, -33], minerSpawn: [732, -33],
  iceSpot: [752, 14], iceSled: [752, 14], iceSawyerSpawn: [752, 14], babySnowFoxSpawn: [752, 14],
  choppableTree: [1062, 0], woodpile: [1062, 0], woodcutterSpawn: [1062, 0],
};

/** Ore rocks that would lie against another rock or the things of the quarry: where they lie instead, with room to walk around them (tiles). */
const ROCKS_MOVED = {
  "1421,402": [1418, 400], "1403,407": [1406, 404], "1430,410": [1431, 411], "1463,412": [1464, 408],
  "1457,443": [1461, 434], "1431,445": [1431, 443], "1442,450": [1437, 440],
};

/** The creatures at the points of interest: [tile x, tile y, name, how many]. The Kraken comes out of its deep onto the bank next to it. */
const AT_PLACES = [
  [700, 860, "Giant Spider", 4], [955, 960, "Forest Guardian", 1], [1290, 770, "Goblin", 7], [420, 1010, "Dire Boar", 5], [1340, 1165, "Siren", 2],
  [1165, 1120, "Marsh Crocodile", 5], [1075, 1195, "Kraken", 1], [860, 455, "Mountain King", 1], [850, 110, "Thunderbird", 1], [1895, 220, "Frost Giant", 1],
  [1545, 515, "Frost Archer", 4], [715, 235, "Phoenix", 1], [525, 232, "Inferno Titan", 1], [365, 190, "Volcano Colossus", 1], [1893, 890, "Crab", 5],
  [1665, 1000, "Crow", 5], [1690, 55, "Mammoth", 3], [775, 745, "Fire Imp", 4], [1262, 935, "Crow", 3], [905, 1145, "Hydra", 2],
];
/** How many live at a lair; one when it is not here. */
const PER_LAIR = {
  Wolf: 4, Goblin: 4, Crow: 4, Hellhound: 3, Salamander: 2, "Lava Serpent": 2, "Cave Bear": 2, Griffin: 2, "Snow Leopard": 3, "Storm Spirit": 3, "Stone Golem": 2,
  "Magma Golem": 2, "Fire Elemental": 3, "Lava Gollum": 4, Ent: 4, "Elder Ent": 2,
};
/** The creatures that live spread over a zone: [name, how many, between which columns (tiles)]. The Great Plain and Stonecrown are quiet. */
const IN_ZONES = {
  "Driftmoor Coast": [["Goblin", 5, 1700, 1960], ["Crow", 7, 1680, 1960], ["Crab", 7, 1700, 1960], ["Turtle", 6, 1700, 1960], ["Sea Lion", 5, 1700, 1960]],
  "Rocky Shore": [["Crab", 7], ["Turtle", 5], ["Gollum", 6], ["Sea Lion", 4], ["Water Spirit", 5], ["Shark", 3]],
  Eldergrove: [
    ["Mosquito", 14, 1000, 1400], ["Frog", 12, 1000, 1400], ["Goblin", 10, 1100, 1450], ["Crow", 10, 1000, 1400], ["Wolf", 28, 480, 1150], ["Ent", 22, 380, 1080],
    ["Bog Troll", 10, 380, 1000], ["Dire Boar", 9, 330, 760], ["Elder Ent", 7, 380, 900], ["Mountain Troll", 5, 440, 800],
  ],
  "Delta Marsh": [["Frog", 9], ["Mosquito", 9], ["Leech", 14], ["Swamp Toad", 13], ["Bog Troll", 9], ["Marsh Crocodile", 5], ["Hydra", 3]],
  "The Great Plain": [["Mountain Goat", 12], ["Crow", 9], ["Wolf", 10], ["Dire Boar", 5], ["Griffin", 3]],
  "Fire Lands": [["Fire Imp", 28], ["Lava Gollum", 22], ["Fire Elemental", 16], ["Salamander", 9], ["Magma Golem", 6], ["Lava Serpent", 5]],
  "Lava Lands": [["Fire Elemental", 9], ["Magma Golem", 10], ["Lava Serpent", 6], ["Salamander", 5]],
  Stonecrown: [["Mountain Goat", 28], ["Harpy", 24], ["Mountain Troll", 16], ["Stone Golem", 16], ["Storm Spirit", 9], ["Cave Bear", 7], ["Granite Golem", 4], ["Griffin", 4]],
  Frostpeak: [["Snow Fox", 12], ["Snow Leopard", 16], ["Storm Spirit", 8], ["Frost Wraith", 8], ["Yeti", 8], ["Mammoth", 5]],
};
/** The ones that live on the beach. */
const ON_BEACH = new Set(["Crab", "Turtle", "Sea Lion"]);
/** The stone road through the mountain pass, and the way of the quest Forty Paces over the coast (tiles): safe, like the roads of ground. */
const SAFE_WAYS = [
  [[970, 40], [932, 110], [960, 165], [998, 215], [985, 270], [920, 320], [915, 375], [950, 412], [1000, 445], [1006, 500], [985, 550]],
  [[1789, 890], [1808, 935], [1800, 960], [1793, 975], [1792, 995], [1796, 1010], [1796, 1022], [1782, 1050], [1742, 1062], [1702, 1066], [1660, 1078], [1620, 1074], [1590, 1068], [1561, 1064], [1520, 1062], [1490, 1062], [1475, 1080]],
  [[1702, 1066], [1692, 1094], [1684, 1120], [1691, 1192]],
];
/** Where the quest Forty Paces needs the land as it was: [the line it is around (tiles of the old map), how far]. */
const QUEST_LAND = [
  [[[575, 1066], [618, 1066]], 20],
  [[[716, 1112], [720, 1150], [716, 1200], [700, 1198]], 22],
  [[[492, 1088], [502, 1078]], 12],
  [[[814, 975], [809, 997], [815, 1031], [800, 1051], [768, 1061], [726, 1064], [686, 1077], [642, 1071], [622, 1063]], 9],
];
/** The spitters of fire in the lava of the Lava Lands. */
const FIRE_SPITTERS = 14;

/** How far (x, y) is from the line between two places. */
function distance(x, y, x0, y0, x1, y1) {
  const [dx, dy] = [x1 - x0, y1 - y0];
  const t = Math.max(0, Math.min(1, ((x - x0) * dx + (y - y0) * dy) / (dx * dx + dy * dy)));
  return Math.hypot(x - x0 - t * dx, y - y0 - t * dy);
}

/** The same "random" numbers every time, so the map only changes when this script does. */
function randomFrom(seed) {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

module.exports = ({ g, W, H, C, OW, old, src, LAIRS, POI, wasInTown }) => {
  /** In the town (where it is now), or within this many tiles of it. */
  const nearTown = (x, y, margin) => [-1, 0, 1].some((a) => [-1, 0, 1].some((b) => wasInTown(x - 682 + a * margin, y + 74 + b * margin)));
  // The grove of the ancient tree is open: the fight against it needs the room.
  // Around it no other light grass, for that would be part of the arena.
  for (let b = -140; b <= 140; b++) {
    for (let a = -140; a <= 140; a++) {
      const i = (824 + b) * W + 842 + a;
      const angle = Math.atan2(b, a);
      const edge = 47.5 + 2.5 * Math.sin(3 * angle - 1.5) + 1.2 * Math.sin(5 * angle) + 0.8 * Math.sin(11 * angle);
      if (Math.hypot(a, b) <= edge) g[i] = g[i] === C.ground ? C.ground : C.light;
      else if (g[i] === C.light) g[i] = C.grass;
    }
  }

  const free = new Set([C.grass, C.dark, C.light, C.ground, C.stone, C.sand, C.shallow]);
  for (const [line, far] of QUEST_LAND) {
    for (let y = 1030; y < H; y++) {
      for (let x = 450; x < 860; x++) {
        const away = Math.min(...line.slice(1).map(([u, v], k) => distance(x, y, ...line[k], u, v)));
        const [was, i] = [old[y * OW + x], y * W + x + 980];
        if (away <= far && (was === C.ship || was === C.pier || was === C.ground || (free.has(was) && [C.rock, C.forest, C.water, C.wall].includes(g[i])))) g[i] = was;
      }
    }
  }
  // The wall of the town has no gaps: a new road may not cut into it.
  for (let y = 565; y < 790; y++) {
    for (let x = 670; x < 880; x++) if (old[y * OW + x] === C.wall || old[y * OW + x] === C.gate) g[(y - 74) * W + x + 682] = old[y * OW + x];
  }
  // The starting zone is closed by its forest.
  const wave = (v, k) => 7 * Math.sin(v / 13 + k) + 5 * Math.sin(v / 5.3 + 2 * k) + 3 * Math.sin(v / 2.9 + 3 * k); // so no edge of it is straight
  for (let y = 750; y < 1010; y++) {
    for (let x = 440; x < 720; x++) {
      const inside = y > 770 + wave(x, 1) && y < 984 + wave(x, 2) && x > 460 + wave(y, 3) && x < 700 + wave(y, 4);
      const cleared = LAIRS.some(([u, v]) => Math.hypot(u - x - 980, v - y) < 26); // the clearing of a lair stays open
      if (inside && !cleared && old[y * OW + x] === C.forest && (![C.ground, C.house, C.wall].includes(g[y * W + x + 980]) || (y >= 776 && y < 976 && x >= 466 && x < 694))) g[y * W + x + 980] = C.forest;
    }
  }
  // The lighthouse is a landmark (see src/landmarks.ts): it stands on open ground.
  for (let y = 446; y < 462; y++) for (let x = 1921; x < 1937; x++) if (Math.hypot(x - 1928, y - 454) < 7.5) g[y * W + x] = C.stone;
  // The gallows tree itself.
  for (let y = 994; y < 1005; y++) for (let x = 1660; x < 1671; x++) if (Math.hypot(x - 1665, y - 999) < 2.7) g[y * W + x] = C.forest;
  // A pond is deep: shallow water only lies along deep water.
  const seen = new Uint8Array(W * H);
  for (let i = 0; i < W * H; i++) {
    if (g[i] !== C.shallow || seen[i]) continue;
    const pond = [i];
    seen[i] = 1;
    let deep = false;
    for (const j of pond) {
      for (const n of [j - 1, j + 1, j - W, j + W, j - W - 1, j - W + 1, j + W - 1, j + W + 1]) {
        if (g[n] === C.water) deep = true;
        if (g[n] === C.shallow && !seen[n]) (seen[n] = 1), pond.push(n);
      }
    }
    if (!deep) for (const j of pond) g[j] = C.water;
  }
  const byColor = new Map(Object.entries(LEGEND).map(([item, color]) => [color, item]));
  const terrains = new Set(Object.values(C));
  const walkable = new Set([C.grass, C.dark, C.light, C.ground, C.stone, C.sand, C.shallow, C.pier, C.snow, C.snowGr, C.hot, C.superHot, C.ice, C.gate]);
  const wide = (x, y, r = 1) => {
    for (let b = -r; b <= r; b++) for (let a = -r; a <= r; a++) if (x + a < 0 || y + b < 0 || x + a >= W || y + b >= H || !walkable.has(g[(y + b) * W + x + a])) return false;
    return true;
  };
  // Where a ball can get to from the square of the town.
  const reached = new Uint8Array(W * H);
  const todo = [640 * W + 1449];
  reached[todo[0]] = 1;
  while (todo.length) {
    const i = todo.pop();
    for (const j of [i - 1, i + 1, i - W, i + W]) if (!reached[j] && wide(j % W, (j / W) | 0)) (reached[j] = 1), todo.push(j);
  }
  const placed = [];
  const zones = ZONES.filter((z) => z.mapId === "town");
  const known = new Int8Array(W * H).fill(-2); // per tile the index of its zone: worked out once
  const zoneOf = (x, y) => {
    const i = y * W + x;
    if (known[i] === -2) known[i] = zones.findIndex((z) => insideOutline(z.outline, x + 0.5, y + 0.5));
    return zones[known[i]]?.name;
  };
  /** The nearest free place to (x, y) that is good, or null. */
  const nearest = (x, y, good, apart = 3, range = 120) => {
    let best = null;
    let far = range * range;
    // Square rings around it, until no ring can have a nearer one.
    for (let ring = 0; ring <= range && ring * ring < far; ring++) {
      for (let b = -ring; b <= ring; b++) {
        for (let a = -ring; a <= ring; a += Math.abs(b) === ring || ring === 0 ? 1 : 2 * ring) {
          const d = a * a + b * b;
          const [u, v] = [x + a, y + b];
          if (d >= far || u < 3 || v < 3 || u >= W - 3 || v >= H - 3 || !good(u, v)) continue;
          if (placed.some((p) => Math.hypot(p.x - u, p.y - v) < apart)) continue;
          far = d;
          best = [u, v];
        }
      }
    }
    return best;
  };
  const at = (x, y) => g[y * W + x];
  const put = (item, x, y) => placed.push({ item, x, y });

  /** The babies outside every zone: last, because they keep away from the jobs and the other creatures. */
  const isBaby = (item) => item.startsWith("baby");
  const awayFromAll = (u, v) => placed.every((p) => isBaby(p.item) || Math.hypot(p.x - u, p.y - v) >= 23);
  for (const babies of [false, true]) for (let i = 0; i < OW * H; i++) {
    const color = (src.data[i * 4] << 16) | (src.data[i * 4 + 1] << 8) | src.data[i * 4 + 2];
    const item = byColor.get(color);
    if (!item || terrains.has(color) || isBaby(item) !== babies) continue;
    const [x, y] = [i % OW, (i / OW) | 0];
    if (item === "ancientTree") put(item, 842, 824);
    else if (item === "fishBasket") put(item, 1359, 616);
    else if (item === "fisherSpawn") put(item, 1354, 616);
    else if (wasInTown(x, y)) put(item, x + 682, y - 74);
    else {
      const [dx, dy] = JOBS_AT[item] ?? [980, 0];
      const floor = {
        oreRock: [C.stone], iceSpot: [C.ice], iceSled: [C.snowGr], babySnowFoxSpawn: [C.snowGr, C.ice],
        choppableTree: [C.grass], crabSpawn: [C.sand, C.stone], babyCrabSpawn: [C.sand],
        babyGoblinSpawn: [C.grass, C.light, C.dark], babyCrowSpawn: [C.grass, C.light, C.dark], babyMosquitoSpawn: [C.grass, C.light, C.dark],
      }[item];
      const creature = NPC_TYPES.some((t) => t.spawnMarker === item);
      // The babies, the coast and the Dragon stay where they were; the other lands are filled again below.
      if (creature && !item.startsWith("baby") && item !== "dragonSpawn" && zoneOf(x + dx, y + dy) !== "Driftmoor Coast") continue;
      if (item === "babyGiantSpawn") continue;
      const isNpc = item.endsWith("Spawn") && !/newcomer|woodcutter|miner|Sawyer/.test(item);
      const spot = /Lamp/.test(item)
        ? [x + dx, y + dy]
        : nearest(x + dx, y + dy, (u, v) => reached[v * W + u] && (!babies || zoneOf(u, v) in IN_ZONES || awayFromAll(u, v)) && !nearTown(u, v, item.startsWith("baby") ? 14 : 0) && (floor ? floor.includes(at(u, v)) && (!item.startsWith("baby") || [[1, 0], [-1, 0], [0, 1], [0, -1]].every(([a, b]) => floor.includes(at(u + a, v + b)))) : at(u, v) !== C.ground || !isNpc) && at(u, v) !== C.pier && at(u, v) !== C.gate, item === "choppableTree" ? 5 : 3);
      if (!spot) throw new Error(`no place for ${item} of ${x}, ${y}`);
      if (Math.hypot(spot[0] - x - dx, spot[1] - y - dy) > 25) console.log("moved far", item, x + dx, y + dy, "->", spot.join());
      put(item, ...spot);
    }
  }
  const random = randomFrom(7);
  const npc = (name) => NPC_TYPES.find((t) => t.name === name);
  /** Reached, and not in the starting zone. */
  const reachedTile = (x, y) => reached[y * W + x] === 1 && !(x >= 1448 && x <= 1672 && y >= 778 && y <= 977);
  /** `count` of a kind close together around a place. */
  const group = (x, y, name, count) => {
    const { spawnMarker } = npc(name);
    for (let n = 0; n < count; n++) {
      const angle = (n / count) * 2 * Math.PI + 0.4;
      const far = count === 1 ? 0 : 6 + count;
      const spot = nearest(Math.round(x + far * Math.cos(angle)), Math.round(y + far * 0.8 * Math.sin(angle)), reachedTile, 6, 60);
      if (!spot) throw new Error(`no place for ${name} at ${x}, ${y}`);
      put(spawnMarker, ...spot);
    }
  };
  for (const [x, y, name] of LAIRS) group(x, y, name, PER_LAIR[name] ?? 1);
  for (const place of AT_PLACES) group(...place);

  // How far every tile is from a safe road (tiles): in two passes over the map.
  const toRoad = new Float32Array(W * H).fill(1e6);
  for (let i = 0; i < W * H; i++) if (g[i] === C.ground) toRoad[i] = 0;
  for (const way of SAFE_WAYS) {
    for (let k = 1; k < way.length; k++) {
      const [[x0, y0], [x1, y1]] = [way[k - 1], way[k]];
      for (let t = 0; t <= 1; t += 0.01) toRoad[Math.round(y0 + (y1 - y0) * t) * W + Math.round(x0 + (x1 - x0) * t)] = 0;
    }
  }
  const from = (i, j, d) => { if (toRoad[j] + d < toRoad[i]) toRoad[i] = toRoad[j] + d; };
  for (let i = W + 1; i < W * H; i++) from(i, i - 1, 1), from(i, i - W, 1), from(i, i - W - 1, Math.SQRT2), from(i, i - W + 1, Math.SQRT2);
  for (let i = W * (H - 1) - 2; i >= 0; i--) from(i, i + 1, 1), from(i, i + W, 1), from(i, i + W + 1, Math.SQRT2), from(i, i + W - 1, Math.SQRT2);

  const people = POI.flatMap(([, list]) => list).filter(([, , kind, name]) => kind === "P" || /The Cape|Pirate Outpost/.test(name));
  const guarded = [...LAIRS, ...AT_PLACES, [842, 805], [842, 844], [822, 824], [862, 824]].map(([x, y]) => [x, y]); // and the grove
  const floors = [C.grass, C.dark, C.light, C.stone, C.sand, C.snow, C.snowGr, C.hot, C.ice, C.shallow];
  // The free places per zone: every second tile is enough.
  /** How far a place is from the starting zone: it has its own creatures, and no strong ones live where new players come out of it. */
  const fromStart = (x, y) => Math.hypot(Math.max(1446 - x, 0, x - 1674), Math.max(776 - y, 0, y - 980));
  const spotsOf = {};
  for (let y = 4; y < H - 4; y += 2) {
    for (let x = 4; x < W - 4; x += 2) {
      const i = y * W + x;
      if (!reached[i] || !floors.includes(g[i]) || toRoad[i] <= 5 || !wide(x, y, 2)) continue;
      const zone = zoneOf(x, y);
      if (zone in IN_ZONES) (spotsOf[zone] ??= []).push([x, y]);
    }
  }
  for (const [zone, spots] of Object.entries(spotsOf)) {
    for (const [name, count, left = 0, right = W] of IN_ZONES[zone] ?? []) {
      const { spawnMarker, aggroRange, stats } = npc(name);
      const clear = aggroRange / 10 + 3;
      const beach = ON_BEACH.has(name);
      const good = ([x, y]) =>
        x >= left && x <= right && fromStart(x, y) > (stats.level <= 30 ? 0 : 70) && toRoad[y * W + x] > clear && beach === (at(x, y) === C.sand) && (zone !== "Driftmoor Coast" || y < 780) &&
        people.every(([u, v]) => Math.hypot(u - x, v - y) > 24 + clear) && guarded.every(([u, v]) => Math.hypot(u - x, v - y) > 28);
      let open = spots.filter(good).filter(([x, y]) => placed.every((p) => Math.hypot(p.x - x, p.y - y) >= (isBaby(p.item) ? 23 : 14)));
      let n = 0;
      for (; n < count && open.length; n++) {
        const [x, y] = open[Math.floor(random() * open.length)];
        put(spawnMarker, x, y);
        open = open.filter(([u, v]) => Math.hypot(u - x, v - y) >= (n < count / 2 ? 45 : 20));
        if (!open.length) open = spots.filter(good).filter(([u, v]) => placed.every((p) => Math.hypot(p.x - u, p.y - v) >= (isBaby(p.item) ? 23 : 14)));
      }
      if (n < count) console.log("only", n, "of", count, name, "in", zone);
    }
  }
  const lava = [];
  for (let y = 4; y < H - 4; y++) for (let x = 4; x < W - 4; x++) if (at(x, y) === C.lava && zoneOf(x, y) === "Lava Lands") lava.push([x, y]);
  let spitters = lava;
  for (let n = 0; n < FIRE_SPITTERS && spitters.length; n++) {
    const [x, y] = spitters[Math.floor(random() * spitters.length)];
    put("fireSpitter", x, y);
    spitters = spitters.filter(([u, v]) => Math.hypot(u - x, v - y) >= 50);
  }
  // After everything has its place, so nothing else moves along.
  for (const [from, to] of Object.entries(ROCKS_MOVED)) {
    const rock = placed.find((p) => p.item === "oreRock" && `${p.x},${p.y}` === from);
    if (!rock) throw new Error(`no ore rock at ${from}`);
    [rock.x, rock.y] = to;
  }
  for (const { item, x, y } of placed) g[y * W + x] = LEGEND[item];
  const counts = {};
  for (const { item } of placed) counts[item] = (counts[item] ?? 0) + 1;
  console.log("markers", placed.length, JSON.stringify(counts));
};
