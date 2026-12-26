import { TILE_SIZE, type GameMap } from "@prymoris/shared";
import { hash2 } from "./grassTexture";
import { valueNoise } from "./rockTexture";
import { BLACK, Stamp, blend, shade } from "./stamps";
import { hexToRgb, setPixel, type ChunkPixels, type Rgb, type TilePainter } from "./terrainChunks";
import { terrainDepthGrid } from "./terrainDepth";

/**
 * The land of the Fire Lands and the Lava Lands: cinder fields, sulfur ground, lava crust and fields of obsidian (to walk on), and
 * basalt columns, that block. What lies on the floors is drawn by drawFloorPlants (woodFloorTexture.ts). Everything is derived
 * from the position.
 */

/** The colors of the low-detail map: roughly what the terrains look like from far away. */
export const CINDER_COLOR = "#46403c";
export const SULFUR_COLOR = "#8d7f55";
export const BASALT_COLOR = "#6d6b70";
export const CRUST_COLOR = "#403536";
export const OBSIDIAN_COLOR = "#2f2b3b";

type Random = (n: number) => number;
const noise = (x: number, y: number, size: number, seed: number) => valueNoise(x, y, size, seed).v;
const clamp01 = (t: number) => Math.max(0, Math.min(1, t));
const grain = (x: number, y: number, amount: number, seed: number) => 1 + (hash2(x, y, seed) - 0.5) * amount;
/** Light from the upper left on soft hills of about this size: about -1 to 1. */
function light(x: number, y: number, size: number, seed: number): number {
  const { dx, dy } = valueNoise(x, y, size, seed);
  return -(dx + dy) * size * 0.5;
}

/** Noise of big, soft spots (30 world units and more) within one tile: only its corners are worked out, which is much faster. */
function softNoise(left: number, top: number, size: number, seed: number): (x: number, y: number) => number {
  const [right, bottom] = [left + TILE_SIZE, top + TILE_SIZE];
  const [a, b, c, d] = [noise(left, top, size, seed), noise(right, top, size, seed), noise(left, bottom, size, seed), noise(right, bottom, size, seed)];
  return (x, y) => {
    const u = (x - left) / TILE_SIZE;
    const v = (y - top) / TILE_SIZE;
    return (a + (b - a) * u) * (1 - v) + (c + (d - c) * u) * v;
  };
}

/** A piece of a floor that is broken into pieces: its middle and its own random number. */
interface Piece {
  x: number;
  y: number;
  id: number;
}
/** One piece in every square of `size` (world units), at most `jitter` of that square from its middle. */
const pieceAt = (cx: number, cy: number, size: number, jitter: number, seed: number): Piece => ({
  x: (cx + 0.5 + (hash2(cx, cy, seed) - 0.5) * jitter) * size,
  y: (cy + 0.5 + (hash2(cx, cy, seed + 1) - 0.5) * jitter) * size,
  id: hash2(cx, cy, seed + 2),
});
/** The pieces that can be the nearest one somewhere in a square of `side` world units, or within `bend` of it. */
export function piecesNear(left: number, top: number, side: number, bend: number, size: number, jitter: number, seed: number): Piece[] {
  const pieces: Piece[] = [];
  for (let cy = Math.floor((top - bend) / size) - 1; cy <= Math.floor((top + side + bend) / size) + 1; cy++) {
    for (let cx = Math.floor((left - bend) / size) - 1; cx <= Math.floor((left + side + bend) / size) + 1; cx++) pieces.push(pieceAt(cx, cy, size, jitter, seed));
  }
  return pieces;
}
/** The nearest piece, how far the border with the next one is, and whether that border is on its lit side (below 0) or not. */
export function nearest(pieces: readonly Piece[], x: number, y: number): { piece: Piece; gap: number; side: number } {
  let [first, second] = [Infinity, Infinity];
  let [piece, next] = [pieces[0], pieces[0]];
  for (const p of pieces) {
    const d = (x - p.x) ** 2 + (y - p.y) ** 2;
    if (d < first) [second, next, first, piece] = [first, piece, d, p];
    else if (d < second) [second, next] = [d, p];
  }
  const apart = Math.hypot(next.x - piece.x, next.y - piece.y) || 1;
  return { piece, gap: (second - first) / (2 * apart), side: (next.x - piece.x + next.y - piece.y) / apart };
}

/** Paints every pixel of a tile with the color that `colorOf` gives for its place; `colorOf` is made once for every tile. */
export const painter = (tileColors: (left: number, top: number) => (x: number, y: number) => Rgb): TilePainter => (_map, tileX, tileY, chunk, px0, py0) => {
  const [left, top] = [tileX * TILE_SIZE, tileY * TILE_SIZE];
  const colorOf = tileColors(left, top);
  for (let ly = 0; ly < TILE_SIZE; ly++) for (let lx = 0; lx < TILE_SIZE; lx++) setPixel(chunk, px0 + lx, py0 + ly, ...colorOf(left + lx, top + ly));
};

const [CINDER_DARK, CINDER_LIGHT] = ["#37322f", "#544a45"].map(hexToRgb);
/** Dark cinders that the wind has blown into soft ripples. */
export const cinderPainter = () =>
  painter((left, top) => {
    const [bend, spots] = [softNoise(left, top, 34, 1301), softNoise(left, top, 48, 1302)];
    return (x, y) => {
      const ripple = Math.sin((x * 0.5 + y + bend(x, y) * 26) * 0.42);
      const color = blend(CINDER_DARK, CINDER_LIGHT, 0.5 + spots(x, y) + ripple * 0.13);
      return shade(color, grain(x, y, 0.3, 1303) + light(x, y, 26, 1304) * 0.07);
    };
  });

/** There is a vent in every square of this size (world units), on the same place as the steam over it (see floorPlantAt). */
export const VENT_CELL = 92;
export const VENT_SEED = 1131;
const VENT_REACH = 90;
const [CLAY_DARK, CLAY_LIGHT, YELLOW, PALE, HOLE] = ["#5f5344", "#7a6b55", "#a3934f", "#c6bd90", "#3a2f28"].map(hexToRgb);
/** Grey clay with yellow sulfur around dark vents. */
export const sulfurPainter = () =>
  painter((left, top) => {
    const vents: { x: number; y: number }[] = [];
    for (let cy = Math.floor((top - VENT_REACH) / VENT_CELL); cy * VENT_CELL < top + VENT_REACH; cy++) {
      for (let cx = Math.floor((left - VENT_REACH) / VENT_CELL); cx * VENT_CELL < left + VENT_REACH; cx++) {
        vents.push({ x: (cx + hash2(cx, cy, VENT_SEED)) * VENT_CELL, y: (cy + hash2(cx, cy, VENT_SEED + 1)) * VENT_CELL });
      }
    }
    const wide = softNoise(left, top, 34, 1312);
    return (x, y) => {
      let far = Infinity;
      for (const v of vents) far = Math.min(far, (x - v.x) ** 2 + (y - v.y) ** 2);
      const d = Math.sqrt(far) + noise(x, y, 12, 1311) * 13 + wide(x, y) * 20;
      let color = blend(CLAY_DARK, CLAY_LIGHT, 0.5 + noise(x, y, 28, 1313));
      if (d < 52) color = blend(color, YELLOW, ((52 - d) / 22) * (0.75 + noise(x, y, 7, 1314) * 0.7));
      if (d < 26) color = blend(color, PALE, ((26 - d) / 9) * (0.8 + noise(x, y, 5, 1315)));
      if (d < 8.5) color = blend(color, HOLE, (8.5 - d) / 2);
      return shade(color, grain(x, y, 0.13, 1316) + light(x, y, 9, 1317) * 0.12);
    };
  });

const [CRUST_DARK, CRUST_LIGHT, HALO, GLOW] = ["#242022", "#4b4446", "#6e2412", "#d2602a"].map(hexToRgb);
const SLAB = 62;
const SLAB_BEND = 21;
/** Cooled lava in ropes, broken into slabs; here and there it still glows between them. */
export const crustPainter = () =>
  painter((left, top) => {
    const slabs = piecesNear(left, top, TILE_SIZE, SLAB_BEND, SLAB, 0.8, 1321);
    const [bendX, bendY, spots, heat] = [softNoise(left, top, 60, 1324), softNoise(left, top, 60, 1325), softNoise(left, top, 40, 1327), softNoise(left, top, 36, 1328)];
    return (x, y) => {
      const [u, v] = [x + bendX(x, y) * 21, y + bendY(x, y) * 21];
      const { piece, gap } = nearest(slabs, u, v);
      const turn = piece.id * 2 * Math.PI;
      const along = (u - piece.x) * Math.cos(turn) + (v - piece.y) * Math.sin(turn);
      const across = (v - piece.y) * Math.cos(turn) - (u - piece.x) * Math.sin(turn);
      const rope = Math.sin((along + (across * across) / 46 + noise(x, y, 22, 1326) * 9) * 0.75);
      let color = blend(CRUST_DARK, CRUST_LIGHT, 0.45 + rope * 0.18 + spots(x, y) * 0.5);
      if (gap < 9) {
        const hot = heat(x, y);
        color = blend(color, HALO, clamp01(1 - gap / 9) * clamp01(0.6 + hot * 2) * 0.5);
        color = blend(color, GLOW, clamp01(1 - gap / 2.6) * clamp01(0.75 + hot * 2.4));
      }
      return shade(color, grain(x, y, 0.08, 1329));
    };
  });

const [GLASS_DARK, GLASS_LIGHT, SHEEN, EDGE_LIT, EDGE_DARK] = ["#15131b", "#3b3549", "#a39bb6", "#8d86a0", "#0b0a0e"].map(hexToRgb);
/** Black glass in plates that each catch the light in their own way. */
export const obsidianPainter = () =>
  painter((left, top) => {
    const plates = piecesNear(left, top, TILE_SIZE, 3, 33, 0.95, 1331);
    return (x, y) => {
      const { piece, gap, side } = nearest(plates, x + noise(x, y, 20, 1334) * 6, y);
      const turn = piece.id * 2 * Math.PI;
      const t = ((x - piece.x) * Math.cos(turn) + (y - piece.y) * Math.sin(turn)) / 20;
      let color = blend(GLASS_DARK, GLASS_LIGHT, 0.42 + t * 0.55);
      const sheen = clamp01(1 - Math.abs(t - 0.25 + noise(x, y, 16, 1335) * 0.35) / 0.1) * (0.25 + 0.5 * ((piece.id * 7) % 1));
      color = blend(color, SHEEN, sheen * 0.7);
      if (gap < 1.4) color = side < 0 ? blend(color, EDGE_LIT, 0.6) : EDGE_DARK;
      return shade(color, grain(x, y, 0.05, 1336));
    };
  });

const FOOT = hexToRgb("#2a2524");
/** The dark ground between basalt columns; the columns are drawn by drawBasalt. */
export const basaltPainter = () => painter(() => (x, y) => shade(FOOT, grain(x, y, 0.14, 1341)));

/** A column stands in every square of this size (world units). */
const COLUMN = 15;
/** No column is higher than this (world units). */
export const COLUMN_MAX = 30;
const DEEP_TILES = 7;
const [TOP_DARK, TOP_LIGHT, FRONT] = ["#4a484d", "#8a8789", "#37353a"].map(hexToRgb);

/**
 * Draws the basalt columns on a chunk whose top-left corner is at world (originX, originY): six-sided pillars of different heights, seen a
 * little from the front, that are higher further from the edge. They hang over what is behind them, and have a shadow to the lower right.
 */
export function drawBasalt(map: GameMap, chunk: ChunkPixels, originX: number, originY: number): void {
  const { width, height, pixels } = chunk;
  // The columns whose top can be on the chunk, or whose shadow falls on it.
  const margin = 2 * COLUMN;
  const [left, top, right, bottom] = [originX - margin, originY - margin, originX + width + margin, originY + height + margin + COLUMN_MAX];
  const tile = (v: number) => Math.floor(v / TILE_SIZE);
  const [tx0, ty0] = [tile(left - COLUMN), tile(top - COLUMN)];
  const cols = tile(right + COLUMN) - tx0 + 1;
  const depth = terrainDepthGrid(map, "basaltColumns", DEEP_TILES, tx0, ty0, cols, tile(bottom + COLUMN) - ty0 + 1);
  if (!depth.some((d) => d > 0)) return;

  const [cx0, cy0] = [Math.floor(left / COLUMN) - 1, Math.floor(top / COLUMN) - 1];
  const across = Math.floor(right / COLUMN) + 1 - cx0 + 1;
  const down = Math.floor(bottom / COLUMN) + 1 - cy0 + 1;
  const columns = Array.from({ length: across * down }, (_, k) => {
    const piece = pieceAt(cx0 + (k % across), cy0 + Math.floor(k / across), COLUMN, 0.62, 1343);
    const [tx, ty] = [tile(piece.x) - tx0, tile(piece.y) - ty0];
    const deep = depth[ty * cols + tx] ?? 0;
    const inner = Math.min(1, deep / DEEP_TILES);
    const tall = deep > 0 && tx >= 0 && tx < cols ? Math.min(COLUMN_MAX, Math.round(5 + inner * 7 + (noise(piece.x, piece.y, 60, 1346) + 0.5) * 12 * (0.3 + inner * 0.7) + piece.id * 5)) : 0;
    return { ...piece, tall, tint: clamp01(tall / COLUMN_MAX) * 0.8 + (piece.id - 0.5) * 0.25 };
  });

  // Which column every place on the ground belongs to, and how far the border with the next one is.
  const wide = right - left;
  const high = bottom - top;
  const xs = Float32Array.from(columns, (c) => c.x - left);
  const ys = Float32Array.from(columns, (c) => c.y - top);
  /** 1 when this column or one next to it stands: only there is something to draw. */
  const near = Uint8Array.from(columns, (_, k) => ([-across - 1, -across, -across + 1, -1, 0, 1, across - 1, across, across + 1].some((d) => (columns[k + d]?.tall ?? 0) > 0) ? 1 : 0));
  const owner = new Int32Array(wide * high).fill(-1);
  const gaps = new Float32Array(wide * high);
  for (let y = 0; y < high; y++) {
    const cy = Math.floor((top + y) / COLUMN) - cy0;
    for (let x = 0; x < wide; x++) {
      const cx = Math.floor((left + x) / COLUMN) - cx0;
      if (near[cy * across + cx] === 0) continue;
      let first = Infinity;
      let second = Infinity;
      let one = 0;
      let two = 0;
      for (let j = cy - 1; j <= cy + 1; j++) {
        for (let k = j * across + cx - 1; k <= j * across + cx + 1; k++) {
          const dx = x - xs[k];
          const dy = y - ys[k];
          const d = dx * dx + dy * dy;
          if (d < first) {
            second = first;
            two = one;
            first = d;
            one = k;
          } else if (d < second) {
            second = d;
            two = k;
          }
        }
      }
      if (columns[one].tall === 0) continue;
      const [a, b] = [columns[one], columns[two]];
      const apart = Math.hypot(b.x - a.x, b.y - a.y) || 1;
      const gap = (second - first) / (2 * apart);
      owner[y * wide + x] = one;
      gaps[y * wide + x] = b.x - a.x + b.y - a.y < 0 ? -gap - 0.001 : gap; // below 0: the lit side
    }
  }
  const tallAt = (x: number, y: number) => (x < 0 || y < 0 || x >= wide || y >= high || owner[y * wide + x] < 0 ? 0 : columns[owner[y * wide + x]].tall);
  const put = (x: number, y: number, color: Rgb, f: number) => {
    const [px, py] = [left + x - originX, top + y - originY];
    if (px < 0 || py < 0 || px >= width || py >= height) return;
    const i = (py * width + px) * 4;
    for (let c = 0; c < 3; c++) pixels[i + c] = color[c] * f;
  };

  for (let y = margin; y < height + margin; y++) {
    for (let x = margin; x < width + margin; x++) {
      if (tallAt(x, y) > 0) continue;
      for (let k = 1; k < 14; k++) {
        if (tallAt(x - k, y - k) <= k * 0.8) continue;
        const i = ((y - margin) * width + x - margin) * 4;
        const f = 1 - 0.45 * (1 - k / 16);
        for (let c = 0; c < 3; c++) pixels[i + c] *= f;
        break;
      }
    }
  }
  // From the back to the front, so that what stands in front covers what is behind it.
  for (let y = 0; y < high; y++) {
    for (let x = 0; x < wide; x++) {
      const k = y * wide + x;
      if (owner[k] < 0) continue;
      const column = columns[owner[k]];
      const [wx, wy] = [left + x, top + y];
      let color = blend(TOP_DARK, TOP_LIGHT, column.tint);
      if (Math.abs(gaps[k]) < 1.6) color = shade(color, gaps[k] < 0 ? 1.22 : 0.72);
      put(x, y - column.tall, color, grain(wx, wy, 0.1, 1347));
      const below = tallAt(x, y + 1);
      if (below >= column.tall || (y + 1 < high && owner[k + wide] === owner[k])) continue;
      const side = 0.95 - ((wx - column.x) / 8) * 0.4;
      const rough = grain(wx, 3, 0.25, 1348) * (Math.abs(gaps[k]) < 0.8 ? 0.8 : 1);
      for (let z = column.tall - 1; z >= below; z--) put(x, y - z, FRONT, side * (0.55 + (0.45 * z) / column.tall) * rough);
    }
  }
}

const [BIT_RED, BIT_DARK, BOMB] = ["#6d3d30", "#262120", "#5c3f37"].map(hexToRgb);
export function cinderBits(r: Random): Stamp {
  const s = new Stamp(4);
  s.disc(0, 0, 0.8 + r(1) * 0.9, r(2) < 0.5 ? BIT_RED : BIT_DARK);
  return s;
}
/** A lump of lava that a volcano threw here, long cold. */
export function lavaBomb(r: Random): Stamp {
  const s = new Stamp(12);
  const radius = 3 + r(1) * 3;
  const edge = (a: number) => radius * (1 + 0.14 * Math.sin(5 * a + r(2) * 6));
  s.disc(1.5, 2, radius, BLACK, 0.3);
  s.shape(0, 0, radius * 1.15, edge, (dx, dy) => shade(BOMB, 1 - ((dx + dy) / radius) * 0.2));
  return s;
}

const STEAM = hexToRgb("#e4e0d4");
/** A thin plume that rises from a vent. */
export function steam(r: Random): Stamp {
  const s = new Stamp(STEAM_REACH);
  for (let k = 0; k < 7; k++) s.disc(k * 3 + r(k) * 8 - 4, -k * 5, 4 + k * 1.5, STEAM, 0.11);
  return s;
}
export const STEAM_REACH = 46;

const [SHARD, SHARD_LIT] = ["#4a4458", "#b3abc6"].map(hexToRgb);
/** Three splinters of obsidian. */
export function glassShards(r: Random): Stamp {
  const s = new Stamp(18);
  for (let k = 0; k < 3; k++) {
    const angle = r(1 + k) * 2 * Math.PI;
    const length = 3 + r(5 + k) * 4;
    const [x, y] = [(r(9 + k) - 0.5) * 14, (r(12 + k) - 0.5) * 14];
    const [u, v] = [x + Math.cos(angle) * length, y + Math.sin(angle) * length];
    s.line([x + 1, y + 1.5, u + 1, v + 1.5], 3.4, 0.6, BLACK, 0.4);
    s.line([x, y, u, v], 3.4, 0.6, SHARD);
    s.line([x - 0.7, y - 0.7, u - 0.5, v - 0.5], 0.9, 0.4, SHARD_LIT);
  }
  return s;
}
