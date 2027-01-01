import { TILE_SIZE, terrainAt, type GameMap, type Terrain } from "@prymoris/shared";
import { hash2 } from "./grassTexture";
import { valueNoise } from "./rockTexture";
import { BLACK, Stamp, blend, shade } from "./stamps";
import { hexToRgb, setPixel, type ChunkPixels, type Rgb, type TilePainter } from "./terrainChunks";

/**
 * The woods besides the forest (see Map in docs/DESIGN.md): birch, pine, ancient and charred wood in Eldergrove, swamp wood in the Delta Marsh, thorn scrub on the Great Plain and snowy pine wood in Frostpeak.
 * They block, like the forest. Everything is derived from the position. Every kind of tree is drawn a few times as a
 * stamp, and the stamps stand all over the wood.
 */

export const WOODS = ["birchWood", "pineWood", "ancientWood", "charredWood", "swampWood", "thornScrub", "snowyPineWood"] as const satisfies readonly Terrain[];
export type Wood = (typeof WOODS)[number];

/** The colors of the low-detail map: roughly what the woods look like from far away. */
export const WOOD_COLORS: Record<Wood, string> = { birchWood: "#66733f", pineWood: "#1f4035", ancientWood: "#34522d", charredWood: "#2f2a28", swampWood: "#485a40", thornScrub: "#5d6239", snowyPineWood: "#9db0b0" };

/** The two colors of the ground between the trees. Little of it shows, so it is simple. */
const GROUND: Record<Wood, readonly [string, string]> = {
  birchWood: ["#4a5228", "#5d5a30"],
  pineWood: ["#3a2f20", "#4a3a26"],
  ancientWood: ["#26391f", "#3c4626"],
  charredWood: ["#363331", "#4c4845"],
  swampWood: ["#22362f", "#2f4a3e"], // dark water
  thornScrub: ["#4b4527", "#5d5430"],
  snowyPineWood: ["#a3afb9", "#c3cdd5"],
};

/** Paints a tile of the ground of a wood. */
export function woodPainter(wood: Wood): TilePainter {
  const [from, to] = GROUND[wood].map(hexToRgb);
  return (_map, tileX, tileY, chunk, px0, py0) => {
    for (let ly = 0; ly < TILE_SIZE; ly++) {
      const y = tileY * TILE_SIZE + ly;
      for (let lx = 0; lx < TILE_SIZE; lx++) {
        const x = tileX * TILE_SIZE + lx;
        const t = Math.max(0, Math.min(1, 0.5 + valueNoise(x, y, 15, 1001).v));
        const f = 0.92 + hash2(x, y, 1002) * 0.16;
        setPixel(chunk, px0 + lx, py0 + ly, (from[0] + (to[0] - from[0]) * t) * f, (from[1] + (to[1] - from[1]) * t) * f, (from[2] + (to[2] - from[2]) * t) * f);
      }
    }
  };
}

type Random = (n: number) => number;
const pick = <T>(list: readonly T[], random: number): T => list[Math.floor(random * list.length)];
const noiseAt = (x: number, y: number, block: number, seed: number) => hash2(Math.floor(x / block), Math.floor(y / block), seed) - 0.5;

/** A bumpy ball of leaves, lit from the upper left, with a thin shadow around its lower right. */
function leaves(s: Stamp, x: number, y: number, radius: number, color: Rgb, r: number, noise: number): void {
  const bumps = 5 + Math.floor(r * 3);
  const edge = (a: number) => radius * (1 + 0.12 * Math.sin(bumps * a + r * 40));
  s.shape(x + 1.5, y + 1.5, radius * 1.12, edge, () => BLACK, 0.2);
  s.shape(x, y, radius * 1.12, edge, (dx, dy, a) => {
    const rim = Math.hypot(dx, dy) > edge(a) - 1.5 ? 0.86 : 1;
    return shade(color, (1 - ((dx + dy) / (radius * Math.SQRT2)) * 0.2) * rim * (1 + noiseAt(x + dx + 99, y + dy + 99, 2, 1010) * noise));
  });
}

const BIRCH_COLORS = ["#76854a", "#697c45", "#858b52", "#5f7743"].map(hexToRgb);
/** Six clumps of light leaves; the white trunk with its dark marks sticks out below. */
function birch(r: Random): Stamp {
  const s = new Stamp(30);
  const radius = 12 + r(1) * 4;
  const color = pick(BIRCH_COLORS, r(2));
  const lean = (r(3) - 0.5) * 7;
  const foot = radius + 6;
  s.line([3, 4, lean + 5, foot + 3], 4, 4, BLACK, 0.3);
  s.line([0, 0, lean, foot], 3.4, 4, hexToRgb("#d3d0c4"));
  s.line([1.2, 0, lean + 1.4, foot], 1.2, 1.2, hexToRgb("#a9a69b"));
  for (let k = 0; k < 4; k++) {
    const t = 0.62 + k * 0.1;
    s.line([lean * t - 1.5, foot * t, lean * t + r(4 + k), foot * t], 1, 0.8, hexToRgb("#3a3733"));
  }
  s.disc(4, 4, radius, BLACK, 0.35);
  for (let k = 0; k < 7; k++) {
    const far = k < 6 ? radius * 0.55 : 0;
    const angle = k * 1.05 + r(8) * 6;
    const [x, y] = [Math.cos(angle) * far, Math.sin(angle) * far];
    leaves(s, x, y, radius * 0.52, shade(color, 1 - ((x + y) / radius) * 0.13 + (r(10 + k) - 0.5) * 0.1), r(20 + k), 0.4);
  }
  return s;
}

const PINE_COLORS = ["#23493c", "#2b5341", "#1f4236"].map(hexToRgb);
/** Four stars of branches on top of each other, each smaller and lighter than the one below. */
function pine(r: Random): Stamp {
  const s = new Stamp(28);
  const radius = 14 + r(1) * 5;
  const color = pick(PINE_COLORS, r(2));
  const spikes = 9 + Math.floor(r(3) * 3);
  const star = (size: number, turn: number) => (a: number) => {
    const part = ((((a + turn) * spikes) / (2 * Math.PI)) % 1 + 1) % 1;
    return size * (0.66 + 0.68 * Math.abs(part - 0.5));
  };
  const turn = r(4) * 6;
  s.shape(4, 5, radius, star(radius, turn), () => BLACK, 0.42);
  [1, 0.74, 0.5, 0.27].forEach((part, k) => {
    const size = radius * part;
    const edge = star(size, turn + k * 0.33);
    if (k > 0) s.shape(1, 2, size, edge, () => BLACK, 0.3);
    s.shape(0, 0, size, edge, (dx, dy, a) => {
      const rib = Math.cos((a + turn + k * 0.33) * spikes) * 0.09;
      return shade(color, 0.84 + k * 0.16 - ((dx + dy) / (size * Math.SQRT2)) * 0.24 + rib + noiseAt(dx + 99, dy + 99, 1, 1011) * 0.2);
    });
  });
  return s;
}

const SNOWY_PINE_COLORS = ["#38564f", "#2f4c47", "#43615a"].map(hexToRgb);
const [CROWN_SNOW, SNOW_SHADOW] = ["#dfe6eb", "#33414d"].map(hexToRgb);
/** A pine with snow on its branches: most on the ends and on the side of the light. */
function snowyPine(r: Random): Stamp {
  const s = new Stamp(28);
  const radius = 14 + r(1) * 5;
  const color = pick(SNOWY_PINE_COLORS, r(2));
  const spikes = 9 + Math.floor(r(3) * 3);
  const star = (size: number, turn: number) => (a: number) => {
    const part = ((((a + turn) * spikes) / (2 * Math.PI)) % 1 + 1) % 1;
    return size * (0.66 + 0.68 * Math.abs(part - 0.5));
  };
  const turn = r(4) * 6;
  s.shape(4, 5, radius, star(radius, turn), () => SNOW_SHADOW, 0.42);
  [1, 0.74, 0.5, 0.27].forEach((part, k) => {
    const size = radius * part;
    const edge = star(size, turn + k * 0.33);
    if (k > 0) s.shape(1, 2, size, edge, () => BLACK, 0.25);
    s.shape(0, 0, size, edge, (dx, dy) => {
      const lit = -(dx + dy) / (size * Math.SQRT2);
      const out = Math.hypot(dx, dy) / size;
      const snow = lit * 0.55 + (out - 0.62) * 0.9 + valueNoise(dx + 50 + r(5) * 99, dy + 50, 6, 1012).v * 0.5 + (k === 3 ? 0.35 : 0);
      return blend(shade(color, 0.9 + k * 0.16 + lit * 0.22), shade(CROWN_SNOW, 0.95 + lit * 0.08), snow * 5);
    });
  });
  return s;
}

const DEAD = hexToRgb("#1d1918");
const DEAD_LIT = hexToRgb("#6a605a");
/** Bare black branches around a broken trunk; now and then the trunk still glows. */
function charredTree(r: Random): Stamp {
  const s = new Stamp(38);
  const radius = 19 + r(1) * 8;
  const arms = 6 + Math.floor(r(2) * 3);
  const branches: { at: [number, number, number, number]; from: number; to: number }[] = [];
  for (let k = 0; k < arms; k++) {
    const a = (k * 2 * Math.PI) / arms + r(3) * 6 + (r(10 + k) - 0.5) * 0.6;
    const length = radius * (0.7 + r(20 + k) * 0.4);
    const [x, y] = [Math.cos(a) * length * 0.5, Math.sin(a) * length * 0.5];
    branches.push({ at: [0, 0, x, y], from: 6, to: 3.6 });
    branches.push({ at: [x, y, Math.cos(a + 0.28) * length, Math.sin(a + 0.28) * length], from: 3.6, to: 1 });
    branches.push({ at: [x, y, x + Math.cos(a - 0.7) * length * 0.45, y + Math.sin(a - 0.7) * length * 0.45], from: 2.8, to: 0.9 });
  }
  for (const { at: [x0, y0, x1, y1], from, to } of branches) s.line([x0 + 5, y0 + 6, x1 + 5, y1 + 6], from, to, BLACK, 0.3);
  for (const { at, from, to } of branches) s.line(at, from, to, DEAD);
  for (const { at: [x0, y0, x1, y1], from } of branches) s.line([x0 - 0.8, y0 - 0.9, x1 - 0.6, y1 - 0.7], from * 0.3, 0.5, DEAD_LIT, 0.8);
  s.disc(0, 0, 6.5, DEAD);
  s.disc(-0.6, -0.6, 4.6, DEAD_LIT);
  s.disc(0, 0, 3, shade(DEAD, 0.7));
  if (r(4) < 0.12) {
    s.disc(0, 0, 5, hexToRgb("#b8501c"), 0.25);
    s.disc(0, 0, 2, hexToRgb("#c8662a"));
  }
  return s;
}

const ANCIENT_COLORS = ["#3c6132", "#466a35", "#34583a"].map(hexToRgb);
const MOSSY = hexToRgb("#5b7139");
/** A young tree between the ancient ones. */
function sapling(r: Random): Stamp {
  const s = new Stamp(24);
  const radius = 12 + r(1) * 4;
  s.disc(4, 4, radius, BLACK, 0.4);
  leaves(s, 0, 0, radius, shade(pick(ANCIENT_COLORS, r(2)), 0.9), r(3), 0.26);
  return s;
}

/** The crown of an ancient tree: rings of clumps of leaves, some of them mossy, over a dark middle. */
function ancientCrown(radius: number, r: Random): Stamp {
  const s = new Stamp(Math.ceil(radius * 1.15) + 9);
  const color = pick(ANCIENT_COLORS, r(2));
  s.disc(7, 8, radius * 0.98, BLACK, 0.4);
  s.disc(0, 0, radius * 0.86, shade(color, 0.55));
  let id = 0;
  for (const [count, ring] of [[13, 0.8], [9, 0.52], [5, 0.24]] as const) {
    for (let k = 0; k < count; k++, id++) {
      const a = (k * 2 * Math.PI) / count + r(30 + id) * 0.45 + r(3) * 6;
      const [x, y] = [Math.cos(a) * ring, Math.sin(a) * ring];
      const light = 1 - (x + y) * 0.2 + (1 - ring) * 0.12 + (r(60 + id) - 0.5) * 0.12;
      leaves(s, x * radius, y * radius, radius * 0.27 * (0.88 + r(90 + id) * 0.3), shade(r(120 + id) < 0.16 ? MOSSY : color, light), r(150 + id), 0.26);
    }
  }
  return s;
}

const ROOT = hexToRgb("#4f3f2b");
const ROOT_LIT = hexToRgb("#75623f");
/** The thick roots that reach out from under an ancient crown. */
function ancientRoots(radius: number, r: Random): Stamp {
  const s = new Stamp(Math.ceil(radius * 1.4) + 6);
  for (let k = 0; k < 9; k++) {
    const a = k * 0.698 + r(1 + k) * 0.5;
    const b = a + (r(11 + k) - 0.5) * 0.9;
    const far = radius * (1.1 + r(21 + k) * 0.22);
    const at = [Math.cos(a) * radius * 0.7, Math.sin(a) * radius * 0.7, Math.cos(b) * far, Math.sin(b) * far] as const;
    s.line([at[0] + 2, at[1] + 3, at[2] + 2, at[3] + 3], 7, 2, BLACK, 0.3);
    s.line(at, 7, 1.6, ROOT);
    s.line([at[0] - 1, at[1] - 1, at[2] - 0.5, at[3] - 0.5], 2.5, 0.6, ROOT_LIT);
  }
  return s;
}

const SWAMP_COLORS = ["#56683f", "#4b6046", "#64704a"].map(hexToRgb);
const HANGING_MOSS = hexToRgb("#a3a88a");
/** A round crown with strands of moss that hang down from it. */
function swampTree(r: Random): Stamp {
  const s = new Stamp(38);
  const radius = 16 + r(1) * 6;
  const color = pick(SWAMP_COLORS, r(2));
  s.disc(4, 6, radius * 0.95, BLACK, 0.35);
  for (let k = 0; k < 8; k++) {
    const a = k * 0.785 + r(3);
    leaves(s, Math.cos(a) * radius * 0.55, Math.sin(a) * radius * 0.55, radius * 0.45, shade(color, 0.92 - (Math.cos(a) + Math.sin(a)) * 0.11), r(10 + k), 0.35);
  }
  leaves(s, -1, -1, radius * 0.45, shade(color, 1.13), r(4), 0.35);
  for (let k = 0; k < 9; k++) {
    const [x, y] = [(r(20 + k) - 0.5) * radius * 1.7, (r(30 + k) - 0.1) * radius * 0.75];
    for (let q = 0; q < 3; q++) s.line([x + q * 1.7, y, x + q * 1.7 + 0.5, y + 6 + r(40 + k + q) * 7], 1.5, 0.6, shade(HANGING_MOSS, 0.72 + q * 0.12), 0.85);
  }
  return s;
}

/** The roots of a swamp tree, that stand in the water around it. */
function swampRoots(r: Random): Stamp {
  const s = new Stamp(38);
  for (let k = 0; k < 8; k++) {
    const a = k * 0.785 + r(50);
    const length = 22 + r(51 + k) * 11;
    const [x, y] = [Math.cos(a) * length, Math.sin(a) * length];
    s.line([0, 0, x, y], 6, 1.6, ROOT);
    s.line([-1, -1, x - 1, y - 1], 2, 0.7, shade(ROOT_LIT, 1.05));
  }
  return s;
}

const SCRUB_COLORS = ["#6d7440", "#7c7a45", "#5d693c"].map(hexToRgb);
const [THORN, BLOSSOM] = ["#574a31", "#d9cf9d"].map(hexToRgb);
/** A thorn bush: thorny branches that stick out of clumps of dry leaves, with a few pale blossoms. */
function thornBush(r: Random): Stamp {
  const s = new Stamp(29);
  const radius = 11.5 + r(1) * 5;
  const color = pick(SCRUB_COLORS, r(2));
  s.disc(3, 4, radius, BLACK, 0.35);
  for (let k = 0; k < 17; k++) {
    const a = k * 0.37 + r(3);
    const length = radius * (0.95 + r(4 + k) * 0.35);
    s.line([0, 0, Math.cos(a) * length, Math.sin(a) * length], 2.4, 0.5, THORN);
  }
  for (let k = 0; k < 6; k++) {
    const a = k * 1.05 + r(30) * 6;
    leaves(s, Math.cos(a) * radius * 0.5, Math.sin(a) * radius * 0.5, radius * 0.42, shade(color, 1 - (Math.cos(a) + Math.sin(a)) * 0.12), r(31 + k), 0.5);
  }
  leaves(s, -1, -1, radius * 0.4, shade(color, 1.12), r(38), 0.5);
  for (let k = 0; k < 4; k++) if (r(50 + k) < 0.35) s.disc((r(54 + k) - 0.5) * radius * 1.4, (r(58 + k) - 0.5) * radius * 1.4, 1.3, BLOSSOM);
  return s;
}

/** How many different trees of every kind there are. */
const LOOKS = 24;
/** The sizes (radius) of the ancient crowns: the deeper in the wood, the bigger. */
export const ANCIENT_SIZES = [20, 27, 34, 41] as const;
const ANCIENT_LOOKS = 6;

const stamps = new Map<string, Stamp>();
/** The stamp with this name; made the first time. */
function stamp(name: string, seed: number, make: (r: Random) => Stamp): Stamp {
  let made = stamps.get(name);
  if (!made) stamps.set(name, (made = make((n) => hash2(n, seed, 1020))));
  return made;
}

interface Kind {
  /** Every square of this many tiles with some of the wood in it has a tree. */
  cell: number;
  make: (r: Random) => Stamp;
  /** What lies below all the crowns, such as roots. */
  below?: (r: Random) => Stamp;
}
const KINDS: Record<Wood, Kind> = {
  birchWood: { cell: 2, make: birch },
  pineWood: { cell: 2, make: pine },
  ancientWood: { cell: 2, make: sapling },
  charredWood: { cell: 3, make: charredTree },
  swampWood: { cell: 3, make: swampTree, below: swampRoots },
  thornScrub: { cell: 2, make: thornBush },
  snowyPineWood: { cell: 2, make: snowyPine },
};
/** Ancient trees stand in squares of this many tiles. */
const ANCIENT_CELL = 5;

const isWood = (map: GameMap, tileX: number, tileY: number, wood: Wood) => terrainAt(map, tileX, tileY) === wood;

export interface WoodTree {
  x: number;
  y: number;
  /** Which of the looks of its kind it has. */
  look: number;
}

/** The tree of a square of tiles: on a random tile of that wood in it, or null when there is none. */
export function woodTreeAt(map: GameMap, wood: Wood, cellX: number, cellY: number): WoodTree | null {
  const { cell } = KINDS[wood];
  const tiles: [number, number][] = [];
  for (let ty = cellY * cell; ty < (cellY + 1) * cell; ty++) for (let tx = cellX * cell; tx < (cellX + 1) * cell; tx++) if (isWood(map, tx, ty, wood)) tiles.push([tx, ty]);
  if (tiles.length === 0) return null;
  const r = (n: number) => hash2(cellX, cellY, 1030 + n);
  const [tx, ty] = pick(tiles, r(0));
  return { x: tx * TILE_SIZE + 1 + Math.floor(r(1) * (TILE_SIZE - 2)), y: ty * TILE_SIZE + 1 + Math.floor(r(2) * (TILE_SIZE - 2)), look: Math.floor(r(3) * LOOKS) };
}

/** The ancient tree of a square of tiles, with its size (index of ANCIENT_SIZES), or null: it only stands where its crown has room. */
export function ancientTreeAt(map: GameMap, cellX: number, cellY: number): (WoodTree & { size: number }) | null {
  const r = (n: number) => hash2(cellX, cellY, 1040 + n);
  const tx = cellX * ANCIENT_CELL + Math.floor(r(0) * ANCIENT_CELL);
  const ty = cellY * ANCIENT_CELL + Math.floor(r(1) * ANCIENT_CELL);
  /** How many tiles around it are all ancient wood. */
  let room = -1;
  const ringIsWood = (n: number) => {
    for (let d = -n; d <= n; d++) if (![[d, -n], [d, n], [-n, d], [n, d]].every(([a, b]) => isWood(map, tx + a, ty + b, "ancientWood"))) return false;
    return true;
  };
  while (room < ANCIENT_SIZES.length && ringIsWood(room + 1)) room++;
  if (room < 1) return null;
  return { x: tx * TILE_SIZE + 5, y: ty * TILE_SIZE + 5, look: Math.floor(r(2) * ANCIENT_LOOKS), size: Math.min(ANCIENT_SIZES.length, room) - 1 };
}

/** How far a tree reaches from its middle at most, with its shadow and roots. */
const REACH = Math.ceil(ANCIENT_SIZES[ANCIENT_SIZES.length - 1] * 1.4) + 6;

/**
 * Draws the trees of the woods on a chunk whose top-left corner is at world (originX, originY). `crownsOnly`: without what lies on the
 * ground under them.
 */
export function drawWoods(map: GameMap, chunk: ChunkPixels, originX: number, originY: number, crownsOnly = false): void {
  const found = new Set<Terrain | null>();
  const [left, right] = [originX - REACH, originX + chunk.width + REACH].map((v) => Math.floor(v / TILE_SIZE));
  const [top, bottom] = [originY - REACH, originY + chunk.height + REACH].map((v) => Math.floor(v / TILE_SIZE));
  for (let ty = top; ty <= bottom; ty++) for (let tx = left; tx <= right; tx++) found.add(terrainAt(map, tx, ty));
  /** What `at` finds in every square of `cell` tiles that can reach the chunk. */
  const all = <T>(cell: number, at: (cellX: number, cellY: number) => T | null): T[] => {
    const list: T[] = [];
    for (let cy = Math.floor(top / cell); cy * cell <= bottom; cy++) {
      for (let cx = Math.floor(left / cell); cx * cell <= right; cx++) {
        const tree = at(cx, cy);
        if (tree) list.push(tree);
      }
    }
    return list;
  };
  const byHeight = (a: WoodTree, b: WoodTree) => a.y - b.y || a.x - b.x; // lower crowns overlap higher ones
  for (const wood of WOODS) {
    if (!found.has(wood)) continue;
    const ancient = wood === "ancientWood" ? all(ANCIENT_CELL, (cx, cy) => ancientTreeAt(map, cx, cy)).sort(byHeight) : [];
    const name = (t: { look: number; size: number }) => `${t.size},${t.look}`;
    const seed = (t: { look: number; size: number }) => 100 + t.size * ANCIENT_LOOKS + t.look;
    const { cell, make, below } = KINDS[wood];
    const trees = all(cell, (cx, cy) => woodTreeAt(map, wood, cx, cy)).sort(byHeight);
    const look = (t: WoodTree) => WOODS.indexOf(wood) * LOOKS + t.look;
    if (below && !crownsOnly) for (const t of trees) stamp(`below ${wood},${t.look}`, look(t), below).drawOn(chunk, originX, originY, t.x, t.y);
    for (const t of trees) {
      if (ancient.some((a) => Math.hypot(a.x - t.x, a.y - t.y) < ANCIENT_SIZES[a.size] * 0.6)) continue; // hidden below its crown
      stamp(`${wood},${t.look}`, look(t), make).drawOn(chunk, originX, originY, t.x, t.y);
    }
    if (!crownsOnly) for (const t of ancient) stamp(`roots,${name(t)}`, seed(t), (r) => ancientRoots(ANCIENT_SIZES[t.size], r)).drawOn(chunk, originX, originY, t.x, t.y);
    for (const t of ancient) stamp(`crown,${name(t)}`, seed(t), (r) => ancientCrown(ANCIENT_SIZES[t.size], r)).drawOn(chunk, originX, originY, t.x, t.y);
  }
}
