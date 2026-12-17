/**
 * Draws docs/frelyord.png (see Frelyord in docs/DESIGN.md): the meadow in the middle and the seven biomes around it,
 * each with its altar deep inside, its NPCs getting stronger on the way there. The same seed always gives the same map.
 * Run with: npx tsx scripts/generateFrelyord.ts (in packages/shared), then npm run generate:map.
 */
import { writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { PNG } from "pngjs";
import { BLOCKING_TERRAINS, MAP_LEGEND, type Marker, type Terrain } from "../src/map";
import { BULLET_RANGE } from "../src/bullets";
import { TILE_SIZE } from "../src/constants";
import {
  ALTAR_DISTANCE,
  FRELYORD_BIOMES,
  MEADOW_RADIUS,
  altarTile,
  biomeAt,
  biomeDirection,
  polarPoint,
  type FrelyordBiome,
} from "../src/frelyordLayout";

const SIZE = 800;
/** Active volcanoes stand at least this far from the center (tiles), so their bullets cannot reach the meadow. */
const VOLCANO_DISTANCE = MEADOW_RADIUS + BULLET_RANGE / TILE_SIZE + 8;

// ---- Random numbers and noise, from a fixed seed ----

function mulberry32(seed: number): () => number {
  let a = seed;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
let random = mulberry32(20261215);
const between = (a: number, b: number) => a + random() * (b - a);

function hash(x: number, y: number, salt: number): number {
  let h = (x * 374761393 + y * 668265263 + salt * 2147483647) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
/** Smooth noise between 0 and 1, with features about `scale` tiles big. */
function noise(x: number, y: number, scale: number, salt = 0): number {
  let total = 0;
  let weight = 0;
  for (let octave = 0, s = scale, w = 1; octave < 3; octave++, s /= 2, w /= 2) {
    const fx = x / s;
    const fy = y / s;
    const ix = Math.floor(fx);
    const iy = Math.floor(fy);
    const tx = fx - ix;
    const ty = fy - iy;
    const sx = tx * tx * (3 - 2 * tx);
    const sy = ty * ty * (3 - 2 * ty);
    const at = (dx: number, dy: number) => hash(ix + dx, iy + dy, salt + octave * 101);
    const top = at(0, 0) + (at(1, 0) - at(0, 0)) * sx;
    const bottom = at(0, 1) + (at(1, 1) - at(0, 1)) * sx;
    total += (top + (bottom - top) * sy) * w;
    weight += w;
  }
  return total / weight;
}

// ---- The grid ----

const terrain: Terrain[] = new Array(SIZE * SIZE).fill("water");
const markers = new Map<number, Marker>();
const index = (x: number, y: number) => y * SIZE + x;
const onMap = (x: number, y: number) => x >= 0 && y >= 0 && x < SIZE && y < SIZE;
const get = (x: number, y: number): Terrain | null => (onMap(x, y) ? terrain[index(x, y)] : null);

/** Which biome owns each tile (its index), or -1 for the meadow, the ridges and the sea around the island. */
const owner = new Int8Array(SIZE * SIZE).fill(-1);
const distanceOf = new Float32Array(SIZE * SIZE);
const acrossOf = new Float32Array(SIZE * SIZE);

/** Sets a tile, but only inside biome `biome` (so nothing spills over a ridge). */
function paint(biome: number, x: number, y: number, t: Terrain): void {
  if (onMap(x, y) && owner[index(x, y)] === biome) terrain[index(x, y)] = t;
}
function disk(biome: number, cx: number, cy: number, r: number, t: Terrain, onlyOver?: (old: Terrain) => boolean): void {
  for (let y = Math.floor(cy - r); y <= Math.ceil(cy + r); y++) {
    for (let x = Math.floor(cx - r); x <= Math.ceil(cx + r); x++) {
      if ((x - cx) ** 2 + (y - cy) ** 2 > r * r) continue;
      const old = get(x, y);
      if (old && (!onlyOver || onlyOver(old))) paint(biome, x, y, t);
    }
  }
}
/** A thick line along points (tiles). */
function stroke(biome: number, points: readonly { x: number; y: number }[], r: number, t: Terrain, onlyOver?: (old: Terrain) => boolean): void {
  for (let i = 0; i < points.length - 1; i++) {
    const a = points[i];
    const b = points[i + 1];
    const steps = Math.ceil(Math.hypot(b.x - a.x, b.y - a.y));
    for (let s = 0; s <= steps; s++) disk(biome, a.x + ((b.x - a.x) * s) / steps, a.y + ((b.y - a.y) * s) / steps, r, t, onlyOver);
  }
}

/**
 * A line from the meadow outwards through biome `biome`: at every distance `d` it lies `side(d)` tiles to the right
 * of the middle of the biome (seen from the center).
 */
function trail(biome: number, from: number, to: number, side: (d: number) => number): { x: number; y: number }[] {
  const direction = biomeDirection(biome);
  const right = { x: Math.cos(direction), y: Math.sin(direction) };
  const points: { x: number; y: number }[] = [];
  for (let d = from; d <= to; d += 3) {
    const p = polarPoint(direction, d);
    points.push({ x: p.x + right.x * side(d), y: p.y + right.y * side(d) });
  }
  return points;
}

/** The point itself, or when it is less than `room` tiles from the border of biome `biome`: moved to the middle until it is not. */
function awayFromRidge(biome: number, p: { x: number; y: number }, room: number): { x: number; y: number } {
  const direction = biomeDirection(biome);
  const right = { x: Math.cos(direction), y: Math.sin(direction) };
  const side = (p.x - 400) * right.x + (p.y - 400) * right.y;
  for (let moved = 0; moved < Math.abs(side); moved += 0.5) {
    const q = { x: p.x - Math.sign(side) * moved * right.x, y: p.y - Math.sign(side) * moved * right.y };
    const at = biomeAt(q.x, q.y);
    if (at.biome === biome && at.toBorder >= room) return q;
  }
  return { x: p.x - side * right.x, y: p.y - side * right.y };
}

/** A point `side` tiles to the right of the middle of biome `biome`, `d` tiles from the center. */
function spot(biome: number, d: number, side: number): { x: number; y: number } {
  return trail(biome, d, d, () => side)[0];
}

/** Can a ball stand with its center on the corner between these four tiles? */
const fits = (x: number, y: number) => [[0, 0], [1, 0], [0, 1], [1, 1]].every(([dx, dy]) => {
  const t = get(x + dx - 1, y + dy - 1);
  return t !== null && !BLOCKING_TERRAINS.has(t);
});

/** The tiles a ball can reach from the player spawn (by their top left corner). */
function reachable(): Uint8Array {
  const seen = new Uint8Array(SIZE * SIZE);
  const queue = [index(FRELYORD_SPAWN.x, FRELYORD_SPAWN.y)];
  seen[queue[0]] = 1;
  while (queue.length) {
    const i = queue.pop()!;
    const x = i % SIZE;
    const y = (i - x) / SIZE;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = x + dx;
      const ny = y + dy;
      if (!onMap(nx, ny) || seen[index(nx, ny)] || !fits(nx, ny)) continue;
      seen[index(nx, ny)] = 1;
      queue.push(index(nx, ny));
    }
  }
  return seen;
}

// ---- Markers ----

/** Does the tile and everything around it (3 x 3) have this floor, and no marker yet? */
function freeFloor(x: number, y: number, floor: Terrain, around = 1): boolean {
  for (let dy = -around; dy <= around; dy++) {
    for (let dx = -around; dx <= around; dx++) {
      if (get(x + dx, y + dy) !== floor || markers.has(index(x + dx, y + dy))) return false;
    }
  }
  return true;
}

let reach = new Uint8Array(0);
/** Puts a marker on a tile when it and its neighbours have the floor, and a ball can get there; returns whether it did. */
function mark(marker: Marker, x: number, y: number, floor: Terrain, needsReach = true): boolean {
  x = Math.round(x);
  y = Math.round(y);
  if (!freeFloor(x, y, floor)) return false;
  if (needsReach && !reach[index(x, y)] && !reach[index(x + 1, y + 1)]) return false;
  markers.set(index(x, y), marker);
  return true;
}
/** Puts a marker on a free tile of that floor near (x, y), looking further and further away. */
function markNear(marker: Marker, x: number, y: number, floor: Terrain, needsReach = true): boolean {
  for (let r = 0; r < 14; r++) {
    for (let tries = 0; tries < 8 + r * 6; tries++) {
      const a = random() * Math.PI * 2;
      if (mark(marker, x + Math.cos(a) * r, y + Math.sin(a) * r, floor, needsReach)) return true;
    }
  }
  return false;
}
/** `count` markers on random tiles of the floor in biome `biome` between these distances from the center. */
function scatter(marker: Marker, count: number, biome: number, floor: Terrain, from: number, to: number, spacing = 6): void {
  const placed: { x: number; y: number }[] = [];
  for (let tries = 0; placed.length < count && tries < count * 4000; tries++) {
    const p = spot(biome, between(from, to), between(-1, 1) * to * 0.45);
    if (placed.some((q) => Math.hypot(q.x - p.x, q.y - p.y) < spacing)) continue;
    if (owner[index(Math.round(p.x), Math.round(p.y))] !== biome) continue;
    if (mark(marker, p.x, p.y, floor)) placed.push(p);
  }
  if (placed.length < count) throw new Error(`could not place ${count} ${marker} (only ${placed.length})`);
}
/** A group of `count` markers close together around (x, y). */
function group(marker: Marker, count: number, x: number, y: number, floor: Terrain): void {
  let placed = 0;
  for (let tries = 0; placed < count && tries < 400; tries++) {
    if (mark(marker, x + between(-4, 4), y + between(-4, 4), floor)) placed++;
  }
  if (placed < count) throw new Error(`could not place a group of ${count} ${marker} at ${x}, ${y}`);
}

// ---- The island, the meadow and the ridges ----

export const FRELYORD_SPAWN = { x: 400, y: 404 };
const coast = (direction: number) => 372 + 9 * Math.sin(3 * direction + 1) + 5 * Math.sin(7 * direction + 2);
/** The ridges between the biomes are this many tiles from their border on both sides. */
const ridgeHalf = (x: number, y: number) => 3.5 + 2.5 * noise(x, y, 20, 7);

function ridgeTerrain(a: FrelyordBiome, b: FrelyordBiome): Terrain {
  if (a === "ice" || b === "ice") return "snowyMountain";
  if ((a === "fire" || a === "lava") && (b === "fire" || b === "lava")) return "inactiveVolcano";
  return "rock";
}

for (let y = 0; y < SIZE; y++) {
  for (let x = 0; x < SIZE; x++) {
    const i = index(x, y);
    const { biome, distance, across, toBorder } = biomeAt(x + 0.5, y + 0.5);
    distanceOf[i] = distance;
    acrossOf[i] = across;
    const direction = Math.atan2(x + 0.5 - 400, 400 - (y + 0.5));
    if (distance > coast(direction < 0 ? direction + Math.PI * 2 : direction)) continue; // the sea
    if (distance <= MEADOW_RADIUS) {
      terrain[i] = distance < 8 ? "stone" : "grass";
      continue;
    }
    if (toBorder < ridgeHalf(x, y)) {
      const n = FRELYORD_BIOMES.length;
      const other = across < 0 ? (biome + n - 1) % n : (biome + 1) % n;
      terrain[i] = ridgeTerrain(FRELYORD_BIOMES[biome].element, FRELYORD_BIOMES[other].element);
      continue;
    }
    owner[i] = biome;
  }
}

/** Roads from the plaza in the middle to the edge of the meadow, one into every biome. */
for (let b = 0; b < FRELYORD_BIOMES.length; b++) {
  const from = polarPoint(biomeDirection(b), 8);
  const to = polarPoint(biomeDirection(b), MEADOW_RADIUS + 1);
  const steps = Math.ceil(Math.hypot(to.x - from.x, to.y - from.y));
  for (let s = 0; s <= steps; s++) {
    const cx = from.x + ((to.x - from.x) * s) / steps;
    const cy = from.y + ((to.y - from.y) * s) / steps;
    for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) {
      const x = Math.round(cx + dx);
      const y = Math.round(cy + dy);
      if (dx * dx + dy * dy <= 4.5 && get(x, y) === "grass") terrain[index(x, y)] = "ground";
    }
  }
}

const own = (b: number) => (x: number, y: number) => onMap(x, y) && owner[index(x, y)] === b;
const fill = (b: number, t: Terrain) => {
  for (let i = 0; i < SIZE * SIZE; i++) if (owner[i] === b) terrain[i] = t;
};
const forEachOwn = (b: number, f: (x: number, y: number, d: number, across: number) => void) => {
  for (let y = 0; y < SIZE; y++) for (let x = 0; x < SIZE; x++) if (owner[index(x, y)] === b) f(x, y, distanceOf[index(x, y)], acrossOf[index(x, y)]);
};
const altarOf = (b: number) => altarTile(b);
/** How far (0 at the meadow, 1 at the altar) a distance is on the way into a biome. */
const depth = (d: number) => Math.min(1, Math.max(0, (d - MEADOW_RADIUS) / (ALTAR_DISTANCE - MEADOW_RADIUS)));

// ---- The biomes: terrain ----

interface Biome {
  paint(): void;
  populate(): void;
}

const WATER = 0;
const STEAM = 1;
const NATURE = 2;
const FIRE = 3;
const LAVA = 4;
const EARTH = 5;
const ICE = 6;

/** The Shattered Isles: sea, with three chains of sand and shallow water to the island of the altar. */
const waterRoutes = [-1, 0, 1].map((k) =>
  trail(WATER, MEADOW_RADIUS + 10, ALTAR_DISTANCE - 18, (d) => (k * (24 + 52 * Math.sin((Math.PI * (d - 50)) / 280)) + 7 * Math.sin(d / 17 + k * 3)) * Math.min(1, (d - MEADOW_RADIUS) / 45, (ALTAR_DISTANCE - 10 - d) / 40)).map((p) => awayFromRidge(WATER, p, 14)),
);
const water: Biome = {
  paint() {
    forEachOwn(WATER, (x, y, d) => {
      if (d < 58) terrain[index(x, y)] = "sand";
      else if (d < 63) terrain[index(x, y)] = "shallowWater";
    });
    for (const route of waterRoutes) {
      stroke(WATER, route, 5, "shallowWater", (t) => t === "water");
      stroke(WATER, route, 3, "sand");
      for (let i = 14; i < route.length - 4; i += 17) {
        disk(WATER, route[i].x, route[i].y, 11, "shallowWater", (t) => t === "water");
        disk(WATER, route[i].x, route[i].y, 8, "sand");
      }
    }
    const a = altarOf(WATER);
    disk(WATER, a.x, a.y, 22, "shallowWater", (t) => t === "water");
    disk(WATER, a.x, a.y, 17, "sand");
  },
  populate() {
    // Every route has NPCs of about the same level, but of other elements.
    const kinds: Marker[][][] = [
      [["snowFoxSpawn", "crabSpawn"], ["seaLionSpawn", "wolfSpawn"], ["sharkSpawn", "yetiSpawn"]],
      [["goblinSpawn", "swampToadSpawn"], ["turtleSpawn", "entSpawn"], ["bogTrollSpawn", "gollumSpawn"]],
      [["fireImpSpawn", "crowSpawn"], ["lavaGollumSpawn", "fireImpSpawn"], ["fireElementalSpawn", "lavaGollumSpawn"]],
    ];
    waterRoutes.forEach((route, k) => {
      for (let i = 6; i < route.length - 2; i += 6) {
        const p = route[i];
        const band = Math.min(2, Math.floor(depth(distanceOf[index(Math.round(p.x), Math.round(p.y))]) * 3));
        const pair = kinds[k][band];
        markNear(pair[(i / 6) % 2], p.x, p.y, "sand");
      }
    });
    const a = altarOf(WATER);
    markNear("waterSpiritSpawn", a.x - 9, a.y + 6, "sand");
    markNear("waterSpiritSpawn", a.x + 9, a.y + 6, "sand");
    markNear("sharkSpawn", a.x, a.y + 12, "sand");
  },
};

/** Mistmire: firm ground between pools of deep and shallow water, with clumps of trees; strong NPCs on the narrow ways. */
const swampRoute = trail(STEAM, MEADOW_RADIUS, ALTAR_DISTANCE, (d) => (34 * Math.sin(d / 41) + 14 * Math.sin(d / 13 + 1)) * Math.min(1, (d - MEADOW_RADIUS) / 40, (ALTAR_DISTANCE - d) / 40));
const steam: Biome = {
  paint() {
    forEachOwn(STEAM, (x, y, d) => {
      const n = noise(x, y, 16, 11);
      const deep = 0.6 - 0.07 * depth(d);
      let t: Terrain = "ground";
      if (n > deep) t = "water";
      else if (n > deep - 0.07) t = "shallowWater";
      else if (noise(x, y, 7, 12) > 0.74) t = "forest";
      else if (noise(x, y, 11, 13) > 0.66) t = "darkGrass";
      terrain[index(x, y)] = d < MEADOW_RADIUS + 6 ? "ground" : t;
    });
    // One way through stays open, 4 tiles wide.
    stroke(STEAM, swampRoute, 2, "ground");
    const a = altarOf(STEAM);
    disk(STEAM, a.x, a.y, 11, "ground");
  },
  populate() {
    // On the way: Bog Trolls block it, the Hydra waits before the altar.
    for (const d of [140, 210, 265]) {
      const p = swampRoute.find((q) => Math.hypot(q.x - 400, q.y - 400) >= d)!;
      markNear("bogTrollSpawn", p.x, p.y, "ground");
    }
    const beforeAltar = swampRoute[swampRoute.length - 8];
    markNear("hydraSpawn", beforeAltar.x, beforeAltar.y, "ground");
    for (let g = 0; g < 6; g++) {
      const p = spot(STEAM, between(80, 180), between(-60, 60));
      for (let tries = 0; tries < 30; tries++) {
        const q = { x: p.x + between(-12, 12), y: p.y + between(-12, 12) };
        if (freeFloor(Math.round(q.x), Math.round(q.y), "ground", 3) && reach[index(Math.round(q.x), Math.round(q.y))]) {
          group("mosquitoSpawn", 4, q.x, q.y, "ground");
          break;
        }
      }
    }
    scatter("leechSpawn", 14, STEAM, "shallowWater", 70, 320, 8);
    scatter("swampToadSpawn", 10, STEAM, "ground", 120, 260, 10);
    scatter("crowSpawn", 8, STEAM, "darkGrass", 90, 240, 8);
    scatter("crowNest", 2, STEAM, "darkGrass", 120, 220, 40);
    scatter("frogSpawn", 6, STEAM, "ground", 70, 200, 12);
    scatter("bogTrollSpawn", 3, STEAM, "ground", 200, 300, 20);
    scatter("bogTrollSpawn", 4, STEAM, "ground", 280, 345, 14);
    const a = altarOf(STEAM);
    markNear("bogTrollSpawn", a.x + 6, a.y, "ground");
    markNear("bogTrollSpawn", a.x - 6, a.y, "ground");
  },
};

/** The Thornwood: a maze of corridors between walls of forest, with clearings; the altar in a clearing deep inside. */
const CELL = 8;
const cellsOfMaze = new Map<string, { cx: number; cy: number; links: Set<string>; clearing: boolean; d: number }>();
const key = (cx: number, cy: number) => `${cx},${cy}`;
const nature: Biome = {
  paint() {
    fill(NATURE, "forest");
    const isOwn = own(NATURE);
    for (let cy = 0; cy < SIZE / CELL; cy++) {
      for (let cx = 0; cx < SIZE / CELL; cx++) {
        const x0 = cx * CELL;
        const y0 = cy * CELL;
        if (![[0, 0], [CELL - 1, 0], [0, CELL - 1], [CELL - 1, CELL - 1]].every(([dx, dy]) => isOwn(x0 + dx, y0 + dy))) continue;
        cellsOfMaze.set(key(cx, cy), { cx, cy, links: new Set(), clearing: false, d: distanceOf[index(x0 + 4, y0 + 4)] });
      }
    }
    const entrancePoint = polarPoint(biomeDirection(NATURE), MEADOW_RADIUS + 14);
    const cells = [...cellsOfMaze.values()];
    const start = cells.reduce((a, b) =>
      Math.hypot(a.cx * CELL + 4 - entrancePoint.x, a.cy * CELL + 4 - entrancePoint.y) < Math.hypot(b.cx * CELL + 4 - entrancePoint.x, b.cy * CELL + 4 - entrancePoint.y) ? a : b,
    );
    // A maze by depth-first search: one way between every two cells.
    const visited = new Set([key(start.cx, start.cy)]);
    const stack = [start];
    while (stack.length) {
      const cell = stack[stack.length - 1];
      const next = [[1, 0], [-1, 0], [0, 1], [0, -1]]
        .map(([dx, dy]) => cellsOfMaze.get(key(cell.cx + dx, cell.cy + dy)))
        .filter((c): c is NonNullable<typeof c> => !!c && !visited.has(key(c.cx, c.cy)));
      if (next.length === 0) {
        stack.pop();
        continue;
      }
      const chosen = next[Math.floor(random() * next.length)];
      cell.links.add(key(chosen.cx, chosen.cy));
      chosen.links.add(key(cell.cx, cell.cy));
      visited.add(key(chosen.cx, chosen.cy));
      stack.push(chosen);
    }
    // A few extra openings, so there is sometimes more than one way.
    for (const cell of cells) {
      for (const [dx, dy] of [[1, 0], [0, 1]]) {
        const other = cellsOfMaze.get(key(cell.cx + dx, cell.cy + dy));
        if (other && !cell.links.has(key(other.cx, other.cy)) && random() < 0.05) {
          cell.links.add(key(other.cx, other.cy));
          other.links.add(key(cell.cx, cell.cy));
        }
      }
    }
    // Clearings: 3 x 3 cells, light grass. One around the altar.
    const altar = altarOf(NATURE);
    const altarCell = cellsOfMaze.get(key(Math.floor(altar.x / CELL), Math.floor(altar.y / CELL)))!;
    const clearings = [altarCell];
    for (let tries = 0; clearings.length < 14 && tries < 5000; tries++) {
      const c = cells[Math.floor(random() * cells.length)];
      if (c.d < 90) continue;
      if (clearings.some((o) => Math.hypot(o.cx - c.cx, o.cy - c.cy) < 6)) continue;
      if (![[-1, -1], [1, -1], [-1, 1], [1, 1]].every(([dx, dy]) => cellsOfMaze.has(key(c.cx + dx, c.cy + dy)))) continue;
      clearings.push(c);
    }
    // Corridors: 4 tiles of grass in the middle of every cell, and to each linked cell.
    for (const cell of cells) {
      const x0 = cell.cx * CELL + 2;
      const y0 = cell.cy * CELL + 2;
      for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) paint(NATURE, x0 + x, y0 + y, "grass");
      for (const link of cell.links) {
        const other = cellsOfMaze.get(link)!;
        const xs = [x0, other.cx * CELL + 2].sort((a, b) => a - b);
        const ys = [y0, other.cy * CELL + 2].sort((a, b) => a - b);
        for (let y = ys[0]; y < ys[1] + 4; y++) for (let x = xs[0]; x < xs[1] + 4; x++) paint(NATURE, x, y, "grass");
      }
    }
    for (const c of clearings) {
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) cellsOfMaze.get(key(c.cx + dx, c.cy + dy))!.clearing = true;
      for (let y = (c.cy - 1) * CELL + 2; y < (c.cy + 1) * CELL + 6; y++) {
        for (let x = (c.cx - 1) * CELL + 2; x < (c.cx + 1) * CELL + 6; x++) paint(NATURE, x, y, "lightGrass");
      }
    }
    // From the meadow into the first cell.
    stroke(NATURE, trail(NATURE, MEADOW_RADIUS - 2, MEADOW_RADIUS + 14, () => 0), 2, "grass");
    stroke(NATURE, [entrancePoint, { x: start.cx * CELL + 4, y: start.cy * CELL + 4 }], 2, "grass");
  },
  populate() {
    const cells = [...cellsOfMaze.values()];
    const corridors = cells.filter((c) => !c.clearing && c.d > 70);
    const pick = <T>(list: T[]) => list[Math.floor(random() * list.length)];
    const along: Marker[][] = [["goblinSpawn", "wolfSpawn"], ["entSpawn", "wolfSpawn"], ["entSpawn", "entSpawn", "elderEntSpawn"]];
    let placed = 0;
    for (let tries = 0; placed < 55 && tries < 20000; tries++) {
      const c = pick(corridors);
      const band = Math.min(2, Math.floor(depth(c.d) * 3));
      if (mark(pick(along[band]), c.cx * CELL + 3.5, c.cy * CELL + 3.5, "grass")) placed++;
    }
    // Goblins: many, on the corridors of the outer two thirds, often in twos and threes.
    let goblins = 0;
    for (let tries = 0; goblins < 60 && tries < 40000; tries++) {
      const c = pick(corridors);
      if (depth(c.d) > 0.62) continue;
      const x = c.cx * CELL + 3.5;
      const y = c.cy * CELL + 3.5;
      if (!mark("goblinSpawn", x, y, "grass")) continue;
      goblins++;
      // A friend or two in the next cell of the corridor.
      for (const link of c.links) {
        if (goblins >= 60 || random() < 0.5) continue;
        const other = cellsOfMaze.get(link)!;
        if (!other.clearing && mark("goblinSpawn", other.cx * CELL + 3.5, other.cy * CELL + 3.5, "grass")) goblins++;
      }
    }
    for (const c of cells.filter((c) => c.clearing && cellsOfMaze.get(key(c.cx, c.cy)) && isClearingMiddle(c))) {
      const x = c.cx * CELL + 4;
      const y = c.cy * CELL + 4;
      const band = Math.min(2, Math.floor(depth(c.d) * 3));
      const altar = altarOf(NATURE);
      if (Math.hypot(altar.x - x, altar.y - y) < 12) {
        markNear("elderEntSpawn", x - 6, y - 5, "lightGrass");
        markNear("elderEntSpawn", x + 6, y + 5, "lightGrass");
        markNear("entSpawn", x + 6, y - 6, "lightGrass");
        continue;
      }
      if (band === 0) {
        // A goblin camp.
        group("goblinSpawn", 4, x, y, "lightGrass");
        markNear("wolfSpawn", x + 8, y, "lightGrass");
      }
      else if (band === 1) {
        group("entSpawn", 2, x, y, "lightGrass");
        markNear("wolfSpawn", x, y, "lightGrass");
      } else {
        group("elderEntSpawn", 1, x, y, "lightGrass");
        group("entSpawn", 2, x, y, "lightGrass");
      }
    }
  },
};
/** Is this cell the middle of a clearing of 3 x 3 cells? */
function isClearingMiddle(c: { cx: number; cy: number }): boolean {
  for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if (!cellsOfMaze.get(key(c.cx + dx, c.cy + dy))?.clearing) return false;
  return true;
}

/** The Cinderfields: burning floor everywhere, with small islands that do not burn, volcanoes and pools of lava. */
const islands: { x: number; y: number; r: number }[] = [];
const fireVolcanoes: { x: number; y: number }[] = [];
const fire: Biome = {
  paint() {
    fill(FIRE, "superHotFloor");
    forEachOwn(FIRE, (x, y, d) => {
      if (d < MEADOW_RADIUS + 10) terrain[index(x, y)] = "hotFloor";
    });
    const a = altarOf(FIRE);
    islands.push({ ...a, r: 10 });
    const isOwn = own(FIRE);
    // A winding chain of islands about 32 tiles apart makes sure there is a way to the altar; more islands around it.
    const chain = trail(FIRE, MEADOW_RADIUS + 14, ALTAR_DISTANCE - 20, (d) => 45 * Math.sin(d / 47) * Math.min(1, (d - MEADOW_RADIUS) / 80));
    for (let i = 0; i < chain.length; i += 11) islands.push({ x: Math.round(chain[i].x), y: Math.round(chain[i].y), r: between(4, 5.5) });
    // The deeper, the further apart: from about 24 tiles to about 44 between their middles.
    for (let tries = 0; tries < 40000; tries++) {
      const p = spot(FIRE, between(MEADOW_RADIUS + 14, 360), between(-1, 1) * 160);
      const x = Math.round(p.x);
      const y = Math.round(p.y);
      if (!isOwn(x, y)) continue;
      const d = distanceOf[index(x, y)];
      const gap = 24 + 20 * depth(d);
      if (islands.some((o) => Math.hypot(o.x - x, o.y - y) < gap)) continue;
      islands.push({ x, y, r: between(4, 6) });
    }
    for (const i of islands) disk(FIRE, i.x, i.y, i.r, "hotFloor");
    // Volcanoes and lava between the islands.
    for (let tries = 0; fireVolcanoes.length < 14 && tries < 20000; tries++) {
      const p = spot(FIRE, between(VOLCANO_DISTANCE, 350), between(-1, 1) * 150);
      if (!isOwn(Math.round(p.x), Math.round(p.y))) continue;
      if (islands.some((o) => Math.hypot(o.x - p.x, o.y - p.y) < o.r + 12)) continue;
      if (fireVolcanoes.some((o) => Math.hypot(o.x - p.x, o.y - p.y) < 45)) continue;
      fireVolcanoes.push(p);
      disk(FIRE, p.x, p.y, between(4, 6), "activeVolcano");
    }
    for (let n = 0, tries = 0; n < 18 && tries < 20000; tries++) {
      const p = spot(FIRE, between(80, 350), between(-1, 1) * 150);
      if (islands.some((o) => Math.hypot(o.x - p.x, o.y - p.y) < o.r + 10)) continue;
      disk(FIRE, p.x, p.y, between(3, 6), "lava", (t) => t === "superHotFloor");
      n++;
    }
  },
  populate() {
    for (const v of fireVolcanoes) mark("fireSpitter", v.x, v.y, "activeVolcano", false);
    scatter("fireImpSpawn", 10, FIRE, "superHotFloor", 65, 150, 14);
    scatter("fireImpSpawn", 6, FIRE, "superHotFloor", 160, 250, 14);
    scatter("fireElementalSpawn", 4, FIRE, "superHotFloor", 175, 250, 16);
    scatter("fireElementalSpawn", 8, FIRE, "superHotFloor", 260, 350, 16);
    const a = altarOf(FIRE);
    markNear("fireElementalSpawn", a.x, a.y - 16, "superHotFloor");
    markNear("fireElementalSpawn", a.x, a.y + 16, "superHotFloor");
  },
};

/** The Ashen Peaks: dead volcanoes with three valleys to the crater of the altar, and live volcanoes along them that keep firing. */
const lavaRoutes = [-1, 0, 1].map((k) =>
  trail(LAVA, MEADOW_RADIUS, ALTAR_DISTANCE, (d) => k * 46 * Math.sin((Math.PI * (d - MEADOW_RADIUS)) / (ALTAR_DISTANCE - MEADOW_RADIUS)) + 6 * Math.sin(d / 11 + k)),
);
const lavaVolcanoes: { x: number; y: number }[] = [];
const lavaCraters: { x: number; y: number; d: number }[] = [];
const lava: Biome = {
  paint() {
    fill(LAVA, "inactiveVolcano");
    for (const route of lavaRoutes) stroke(LAVA, route, 3, "hotFloor");
    // Two crossings between the valleys.
    for (const d of [150, 245]) {
      const points = [-1, -0.5, 0, 0.5, 1].map((k) => lavaRoutes[1][Math.round((d - MEADOW_RADIUS) / 3)]).map((p) => p);
      const left = lavaRoutes[0][Math.round((d - MEADOW_RADIUS) / 3)];
      const right = lavaRoutes[2][Math.round((d - MEADOW_RADIUS) / 3)];
      stroke(LAVA, [left, points[0], right], 2.5, "hotFloor");
    }
    for (const route of lavaRoutes) {
      for (let i = 22; i < route.length - 10; i += 24) {
        const c = route[i];
        disk(LAVA, c.x, c.y, 9, "hotFloor");
        disk(LAVA, c.x + 3, c.y - 2, 2.5, "lava");
        lavaCraters.push({ x: c.x, y: c.y, d: distanceOf[index(Math.round(c.x), Math.round(c.y))] });
      }
    }
    const a = altarOf(LAVA);
    disk(LAVA, a.x, a.y, 15, "hotFloor");
    for (const [dx, dy] of [[-9, -8], [10, -6], [-7, 10]]) disk(LAVA, a.x + dx, a.y + dy, 2.5, "lava");
    // Live volcanoes beside the valleys, about every 30 tiles, on alternating sides.
    for (const route of lavaRoutes) {
      for (let i = Math.ceil((VOLCANO_DISTANCE - MEADOW_RADIUS) / 3), side = 1; i < route.length - 4; i += 10, side = -side) {
        const p = route[i];
        const q = route[i + 1];
        const len = Math.hypot(q.x - p.x, q.y - p.y) || 1;
        const v = { x: p.x + (-(q.y - p.y) / len) * side * 10, y: p.y + ((q.x - p.x) / len) * side * 10 };
        if (lavaVolcanoes.some((o) => Math.hypot(o.x - v.x, o.y - v.y) < 22)) continue;
        lavaVolcanoes.push(v);
        disk(LAVA, v.x, v.y, 4, "activeVolcano", (t) => t === "inactiveVolcano");
      }
    }
  },
  populate() {
    for (const v of lavaVolcanoes) mark("fireSpitter", v.x, v.y, "activeVolcano", false);
    for (const c of lavaCraters) {
      const band = Math.min(2, Math.floor(depth(c.d) * 3));
      if (band < 2) group("lavaGollumSpawn", band + 1, c.x - 3, c.y + 3, "hotFloor");
      else group("magmaGolemSpawn", 1, c.x - 3, c.y + 3, "hotFloor");
    }
    for (const route of lavaRoutes) {
      for (let i = 16; i < route.length - 6; i += 24) markNear(depth(distanceOf[index(Math.round(route[i].x), Math.round(route[i].y))]) > 0.66 ? "magmaGolemSpawn" : "lavaGollumSpawn", route[i].x, route[i].y, "hotFloor");
    }
    const a = altarOf(LAVA);
    markNear("magmaGolemSpawn", a.x - 8, a.y, "hotFloor");
    markNear("magmaGolemSpawn", a.x + 8, a.y + 2, "hotFloor");
  },
};

/** Giant's Reach: canyons in the rock; side canyons with stony glades leave the main one and come back to it further on; one narrow pass, where the Giant stands, leads to the high plateau of the altar. */
/** The pass of the Giant begins here. */
export const GIANT_PASS_DISTANCE = 228;
const PLATEAU_DISTANCE = 276;
const earthRoute = trail(EARTH, MEADOW_RADIUS, ALTAR_DISTANCE, (d) => (40 * Math.sin(d / 37) + 10 * Math.sin(d / 12 + 2)) * Math.min(1, (ALTAR_DISTANCE - d) / 90, (d - MEADOW_RADIUS) / 100));
const glades: { x: number; y: number; d: number }[] = [];
/**
 * The pass of the Giant: a straight corridor to the west, from x `east` to `west` (not included), exactly PASS_WIDTH tiles
 * wide. The Giant (52 units) fits in it, but no player (20 units) fits beside him. He waits in a niche on its north side, so the
 * corridor is free while he is at home. Only the corridor and the niche are ground: the Giant cannot leave them, so nobody
 * can lure him to a wider place and run around him.
 */
const PASS_WIDTH = 6;
function giantPass(): { west: number; east: number; top: number; niche: { west: number; width: number; depth: number } } {
  const door = earthRoute.find((p) => Math.hypot(p.x - 400, p.y - 400) >= GIANT_PASS_DISTANCE)!;
  const east = Math.round(door.x);
  return { west: east - 32, east, top: Math.round(door.y) - PASS_WIDTH / 2, niche: { west: east - 20, width: 7, depth: 6 } };
}
/** On the main canyon itself. */
const MAIN = "main";
/** A point of a side canyon: how deep in the biome, how far to the right of its middle, and how big the glade is there. */
type CanyonPoint = readonly [d: number, side: number | typeof MAIN, glade?: number];
/** The side canyons, all before the pass. They begin and end on the main canyon or on another side canyon: none is a dead end. */
const SIDE_CANYONS: readonly { points: readonly CanyonPoint[] }[] = [
  // Early to the left, and back where the main canyon swings to that side.
  { points: [[68, MAIN], [92, -22, 6], [118, -34, 7], [146, MAIN]] },
  // The long way on the right, with a way back halfway.
  { points: [[98, MAIN], [122, 34, 7], [152, 44, 8], [184, 52, 8], [206, 26, 7], [219, MAIN]] },
  { points: [[152, 44], [162, 4, 7], [172, MAIN]] },
  // A shorter one deep on the left.
  { points: [[172, MAIN], [188, -66, 7], [208, -50, 7], [215, MAIN]] },
];
function canyonPoint([d, side]: CanyonPoint): { x: number; y: number } {
  return side === MAIN ? earthRoute.find((p) => Math.hypot(p.x - 400, p.y - 400) >= d)! : spot(EARTH, d, side);
}
/** The line through these points, with a point about every 3 tiles that is moved a little, so it winds. */
function winding(points: readonly { x: number; y: number }[]): { x: number; y: number }[] {
  const line = [points[0]];
  for (let i = 0; i < points.length - 1; i++) {
    const [a, b] = [points[i], points[i + 1]];
    const steps = Math.ceil(Math.hypot(b.x - a.x, b.y - a.y) / 3);
    for (let n = 1; n <= steps; n++) {
      const [x, y] = [a.x + ((b.x - a.x) * n) / steps, a.y + ((b.y - a.y) * n) / steps];
      const bend = 22 * Math.sin((Math.PI * n) / steps);
      line.push({ x: x + (noise(x, y, 18, 41) - 0.5) * bend, y: y + (noise(x, y, 18, 42) - 0.5) * bend });
    }
  }
  return line;
}
const earth: Biome = {
  paint() {
    fill(EARTH, "rock");
    // The main canyon, narrowing to the pass.
    stroke(EARTH, earthRoute.filter((p) => Math.hypot(p.x - 400, p.y - 400) < GIANT_PASS_DISTANCE - 6), 4, "ground");
    // The pass of the Giant: stone, ground where he can walk, and stone again up to the plateau.
    const pass = giantPass();
    const middle = pass.top + PASS_WIDTH / 2;
    const away = (p: { x: number; y: number }) => Math.hypot(p.x - 400, p.y - 400);
    stroke(EARTH, [...earthRoute.filter((p) => away(p) >= GIANT_PASS_DISTANCE - 6 && away(p) < GIANT_PASS_DISTANCE), { x: pass.east + 3, y: middle }], 4, "stone");
    stroke(EARTH, [{ x: pass.west - 2, y: middle }, ...earthRoute.filter((p) => p.x < pass.west - 6 && away(p) <= PLATEAU_DISTANCE + 2)], 2.5, "stone");
    const box = (x0: number, x1: number, y0: number, y1: number, t: Terrain) => {
      for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) paint(EARTH, x, y, t);
    };
    box(pass.west, pass.east, pass.top - 1, pass.top + PASS_WIDTH + 1, "rock");
    box(pass.west, pass.east, pass.top, pass.top + PASS_WIDTH, "ground");
    box(pass.niche.west, pass.niche.west + pass.niche.width, pass.top - pass.niche.depth, pass.top, "ground");
    // Side canyons: every one of them leads on.
    for (const { points } of SIDE_CANYONS) stroke(EARTH, winding(points.map(canyonPoint)), 2.5, "ground");
    for (const { points } of SIDE_CANYONS) {
      for (const [d, side, r] of points) {
        if (side === MAIN || !r) continue;
        const p = canyonPoint([d, side]);
        disk(EARTH, p.x, p.y, r, "stone");
        glades.push({ ...p, d: distanceOf[index(Math.round(p.x), Math.round(p.y))] });
      }
    }
    // The plateau behind the pass: stone, with rocks standing on it.
    const a = altarOf(EARTH);
    forEachOwn(EARTH, (x, y, d) => {
      if (d > PLATEAU_DISTANCE && Math.hypot(x - a.x, y - a.y) < 58 && noise(x, y, 6, 21) < 0.72) terrain[index(x, y)] = "stone";
    });
    stroke(EARTH, earthRoute.filter((p) => Math.hypot(p.x - 400, p.y - 400) >= PLATEAU_DISTANCE), 3, "stone");
    disk(EARTH, a.x, a.y, 10, "stone");
  },
  populate() {
    const { top, niche } = giantPass();
    if (!mark("giantSpawn", niche.west + Math.floor(niche.width / 2), top - niche.depth / 2, "ground")) throw new Error("no room for the Giant");
    for (const g of glades) {
      if (!reach[index(Math.round(g.x), Math.round(g.y))]) continue;
      const band = Math.min(2, Math.floor(depth(g.d) * 3));
      if (band === 0) group("gollumSpawn", 2, g.x, g.y, "stone");
      else group("turtleSpawn", 2, g.x, g.y, "stone");
      if (band >= 1) markNear("gollumSpawn", g.x, g.y, "stone");
    }
    for (let i = 10; i < earthRoute.length - 8; i += 9) {
      const p = earthRoute[i];
      const d = Math.hypot(p.x - 400, p.y - 400);
      if (d > GIANT_PASS_DISTANCE - 20) break;
      markNear(depth(d) < 0.33 ? "goblinSpawn" : "gollumSpawn", p.x, p.y, "ground");
    }
    scatter("graniteGolemSpawn", 6, EARTH, "stone", PLATEAU_DISTANCE + 8, 370, 14);
    const a = altarOf(EARTH);
    markNear("graniteGolemSpawn", a.x + 7, a.y, "stone");
    markNear("graniteGolemSpawn", a.x - 7, a.y, "stone");
  },
};

/** The Rimefrost: snowy mountains with narrow passes between wide plains of snow; deep in a side valley the Baby Giant keeps the Giant's ring. */
const icePlains = [
  { d: 105, side: -20, rx: 26 },
  { d: 170, side: 28, rx: 30 },
  { d: 238, side: -18, rx: 34 },
  { d: 300, side: 20, rx: 30 },
];
/** The dead end of the side valley where the Baby Giant keeps the Giant's ring. */
const ringValley = { d: 250, side: -75 };
const ice: Biome = {
  paint() {
    fill(ICE, "snowyMountain");
    const centers = icePlains.map((p) => spot(ICE, p.d, p.side));
    const altar = altarOf(ICE);
    icePlains.forEach((p, i) => disk(ICE, centers[i].x, centers[i].y, p.rx, "snow"));
    disk(ICE, altar.x, altar.y, 20, "snow");
    // Bare patches of snowy ground on the plains.
    forEachOwn(ICE, (x, y) => {
      if (terrain[index(x, y)] === "snow" && noise(x, y, 9, 31) > 0.66) terrain[index(x, y)] = "snowyGround";
    });
    // The passes: narrow and winding, from the meadow to the first plain, from plain to plain and on to the altar.
    const stops = [polarPoint(biomeDirection(ICE), MEADOW_RADIUS - 2), ...centers, altar];
    for (let i = 0; i < stops.length - 1; i++) {
      const a = stops[i];
      const b = stops[i + 1];
      const mid = { x: (a.x + b.x) / 2 + between(-12, 12), y: (a.y + b.y) / 2 + between(-12, 12) };
      stroke(ICE, [a, mid, b], 2, "snowyGround", (t) => t === "snowyMountain");
    }
    // The side valley of the ring: from the third plain, far to the side, a dead end.
    const valleyEnd = spot(ICE, ringValley.d, ringValley.side);
    ringValleyEnd.x = valleyEnd.x;
    ringValleyEnd.y = valleyEnd.y;
    stroke(ICE, [centers[2], { x: (centers[2].x + valleyEnd.x) / 2 + 6, y: (centers[2].y + valleyEnd.y) / 2 - 6 }, valleyEnd], 2, "snowyGround", (t) => t === "snowyMountain");
    disk(ICE, valleyEnd.x, valleyEnd.y, 10, "snow");
  },
  populate() {
    const centers = icePlains.map((p) => spot(ICE, p.d, p.side));
    // The plains get harder one by one: Snow Foxes, then Frost Wraiths that slow and Yetis that freeze, then Mammoths.
    group("snowFoxSpawn", 3, centers[0].x, centers[0].y, "snow");
    markNear("frostWraithSpawn", centers[0].x + 10, centers[0].y, "snow");
    for (const dx of [-14, 0, 14]) markNear("frostWraithSpawn", centers[1].x + dx, centers[1].y + 10, "snow");
    markNear("yetiSpawn", centers[1].x + 12, centers[1].y - 10, "snow");
    for (const dx of [-16, 16]) markNear("yetiSpawn", centers[2].x + dx, centers[2].y + 6, "snow");
    group("mammothSpawn", 2, centers[2].x, centers[2].y - 10, "snow");
    markNear("frostWraithSpawn", centers[2].x, centers[2].y + 14, "snow");
    group("mammothSpawn", 3, centers[3].x, centers[3].y, "snow");
    for (const dx of [-12, 12]) markNear("yetiSpawn", centers[3].x + dx, centers[3].y + 12, "snow");
    // On the passes: Frost Wraiths, so getting through is slow.
    scatter("frostWraithSpawn", 5, ICE, "snowyGround", 70, 220, 18);
    if (!mark("babyGiantSpawn", ringValleyEnd.x, ringValleyEnd.y, "snow")) throw new Error("no room for the Baby Giant");
    const a = altarOf(ICE);
    for (const [dx, dy] of [[-8, -6], [8, -6]]) markNear("yetiSpawn", a.x + dx, a.y + dy, "snow");
    markNear("mammothSpawn", a.x, a.y + 10, "snow");
  },
};
const ringValleyEnd = { x: 0, y: 0 };

const BIOMES: Record<number, Biome> = { [WATER]: water, [STEAM]: steam, [NATURE]: nature, [FIRE]: fire, [LAVA]: lava, [EARTH]: earth, [ICE]: ice };

/** The seeds of every biome, for its terrain and for its NPCs: a change in one biome leaves the others as they are. */
const SEEDS: readonly (readonly [paint: number, populate: number])[] = [
  [20261215, 3241463127],
  [20261215, 1297754199],
  [20261215, 2389517355],
  [3550350238, 3479848501],
  [1865061993, 3720460689],
  [1865061993, 3336813507],
  [2169615378, 1482518794],
];
const ALTAR_SEED = 3305404324;

Object.values(BIOMES).forEach((b, i) => {
  random = mulberry32(SEEDS[i][0]);
  b.paint();
});

// The altars stand on the floor around them.
const altarMarker: Record<FrelyordBiome, Marker> = {
  water: "waterAltar",
  steam: "steamAltar",
  nature: "natureAltar",
  fire: "fireAltar",
  lava: "lavaAltar",
  earth: "earthAltar",
  ice: "iceAltar",
};
const problems: string[] = [];
markers.set(index(FRELYORD_SPAWN.x, FRELYORD_SPAWN.y), "playerSpawn");
markers.set(index(FRELYORD_SPAWN.x, FRELYORD_SPAWN.y - 4), "wizardSpawn");
reach = reachable();
random = mulberry32(ALTAR_SEED);
FRELYORD_BIOMES.forEach((b, i) => {
  const a = altarOf(i);
  if (!markNear(altarMarker[b.element], a.x, a.y, terrain[index(a.x, a.y)], false)) throw new Error(`no room for the ${b.element} altar`);
  if (!reach[index(a.x, a.y)] && !reach[index(a.x + 1, a.y + 1)]) problems.push(`the ${b.element} altar cannot be reached`);
});
for (const [i, b] of Object.values(BIOMES).entries()) {
  random = mulberry32(SEEDS[i][1]);
  try {
    b.populate();
  } catch (e) {
    problems.push(String(e));
  }
}

// ---- Write the image ----

const colorOf = new Map(MAP_LEGEND.map((l) => [l.item, l.color]));
const png = new PNG({ width: SIZE, height: SIZE });
for (let i = 0; i < SIZE * SIZE; i++) {
  const color = colorOf.get(markers.get(i) ?? terrain[i])!;
  png.data[i * 4] = parseInt(color.slice(1, 3), 16);
  png.data[i * 4 + 1] = parseInt(color.slice(3, 5), 16);
  png.data[i * 4 + 2] = parseInt(color.slice(5, 7), 16);
  png.data[i * 4 + 3] = 255;
}
if (process.env.REACH_IMAGE) {
  // For debugging: walkable tiles a ball cannot reach from the spawn are magenta.
  const debug = new PNG({ width: SIZE, height: SIZE });
  debug.data.set(png.data);
  for (let i = 0; i < SIZE * SIZE; i++) {
    if (!BLOCKING_TERRAINS.has(terrain[i]) && terrain[i] !== "water" && !reach[i]) debug.data.set([255, 0, 255, 255], i * 4);
  }
  writeFileSync(process.env.REACH_IMAGE, PNG.sync.write(debug));
}
const output = fileURLToPath(new URL("../../../docs/frelyord.png", import.meta.url));
writeFileSync(output, PNG.sync.write(png));
const counts: Record<string, number> = {};
for (const m of markers.values()) counts[m] = (counts[m] ?? 0) + 1;
console.log(`wrote ${output}`, counts);
if (problems.length) {
  console.error(problems.join("\n"));
  process.exit(1);
}
