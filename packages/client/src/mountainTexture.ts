import { TILE_SIZE, terrainAt, type GameMap } from "@prymoris/shared";
import { nearest, painter, piecesNear } from "./fireTexture";
import { hash2 } from "./grassTexture";
import { drawShadow, valueNoise } from "./rockTexture";
import { BLACK, Stamp, blend, shade } from "./stamps";
import { hexToRgb, type ChunkPixels } from "./terrainChunks";
import { terrainDepthGrid } from "./terrainDepth";

/**
 * The land of Stonecrown besides its mountains and its stone (rockTexture.ts, stoneTexture.ts): scree slopes and mountain meadows to
 * walk on, and layered rock, that blocks. Its pines are in woodTexture.ts. Everything is derived from the position.
 */

/** The colors of the low-detail map: roughly what the terrains look like from far away. */
export const SCREE_COLOR = "#746f68";
export const MOUNTAIN_MEADOW_COLOR = "#75825a";
export const LAYERED_ROCK_COLOR = "#96836d";

type Random = (n: number) => number;
const noise = (x: number, y: number, size: number, seed: number) => valueNoise(x, y, size, seed).v;
const grain = (x: number, y: number, amount: number, seed: number) => 1 + (hash2(x, y, seed) - 0.5) * amount;

const [BIG_STONE, SMALL_STONE] = [17, 9];
const [STONE_GREY, STONE_BROWN, GAP_DEEP, GAP] = ["#827e79", "#847b6d", "#3b3834", "#45413c"].map(hexToRgb);
/** Loose, sharp stones of two sizes that lie on top of each other. */
export const screePainter = () =>
  painter((left, top) => {
    const big = piecesNear(left, top, TILE_SIZE, 0, BIG_STONE, 0.9, 1501);
    const small = piecesNear(left, top, TILE_SIZE, 0, SMALL_STONE, 0.9, 1504);
    return (x, y) => {
      let size = BIG_STONE;
      let at = nearest(big, x, y);
      if (at.piece.id > 0.5) [size, at] = [SMALL_STONE, nearest(small, x, y)];
      const { piece, gap } = at;
      if (gap <= 0.9) return shade(size === BIG_STONE ? GAP_DEEP : GAP, grain(x, y, 0.08, 1507));
      const [u, v] = [x - piece.x, y - piece.y];
      const turn = piece.id * 40;
      const tone = 0.78 + ((piece.id * 13) % 1) * 0.36;
      const facet = u * Math.cos(turn) + v * Math.sin(turn) > 0 ? 0.07 : -0.05;
      return shade(blend(STONE_GREY, STONE_BROWN, (piece.id * 29) % 1), tone * (1 - ((u + v) / size) * 0.42 + facet) * grain(x, y, 0.08, 1507));
    };
  });

/** Above BARE_FROM the stone shows through the grass of a mountain meadow. */
const bareAt = (x: number, y: number) => noise(x, y, 22, 1511) + noise(x, y, 7, 1512) * 0.4;
const BARE_FROM = 0.4;
const [ALP_DARK, ALP_LIGHT, BARE_DARK, BARE_LIGHT] = ["#5f7450", "#7f8a5c", "#7d7a72", "#928e84"].map(hexToRgb);
/** Short, pale grass on a slope, with bare stone here and there. */
export const mountainMeadowPainter = () =>
  painter(() => (x, y) => {
    const { dx, dy } = valueNoise(x, y, 9, 1513);
    const grass = shade(blend(ALP_DARK, ALP_LIGHT, 0.5 + noise(x, y, 34, 1514)), 1 - (dx + dy) * 0.45);
    const bare = (bareAt(x, y) - BARE_FROM) * 9;
    const color = bare > 0 ? blend(grass, blend(BARE_DARK, BARE_LIGHT, 0.5 + noise(x, y, 6, 1515)), bare) : grass;
    return shade(color, grain(x, y, 0.15, 1516));
  });
/** Flowers do not stand on the bare stone. */
export const mountainFlowersGrow = (x: number, y: number) => bareAt(x, y) < BARE_FROM - 0.05;

const PEBBLE = hexToRgb("#918d86");
const FLOWERS = ["#c9c2d8", "#d9d4b8", "#8f86b5"].map(hexToRgb);
export function meadowStone(r: Random): Stamp {
  const s = new Stamp(10);
  const radius = 2.5 + r(1) * 3;
  s.disc(1, 1.5, radius, BLACK, 0.2);
  s.shape(0, 0, radius * 1.2, (a) => radius * (1 + 0.13 * Math.sin(a * 4 + r(2) * 6)), (dx, dy) => shade(PEBBLE, 1.02 - (dx + dy) * 0.04));
  return s;
}
/** A few small flowers of one kind. */
export function mountainFlowers(r: Random): Stamp {
  const s = new Stamp(9);
  const color = FLOWERS[Math.floor(r(1) * FLOWERS.length)];
  for (let k = 0; k < 5; k++) s.disc((r(2 + k) - 0.5) * 12, (r(8 + k) - 0.5) * 10, 1.2, color);
  return s;
}

const LAYERS = ["#7d6653", "#94806a", "#6f594c", "#a29079", "#85705f", "#9a8a75"].map(hexToRgb);
/** The layers rise from the edge over this many tiles; further in the rock is flat. */
const LAYERED_TILES = 6.2;
/** How far to both sides (world units) the slope is measured. */
const STEP = 3;
/** The flat top of layered rock; drawLayeredRock draws its layers. */
export const layeredRockPainter = () => painter(() => () => LAYERS[5]);

/** Draws the layers of the rock as steps that go up from its edge, on its own tiles only. */
export function drawLayeredRock(map: GameMap, chunk: ChunkPixels, originX: number, originY: number): void {
  const { width, height, pixels } = chunk;
  const [tx0, ty0] = [Math.floor(originX / TILE_SIZE) - 2, Math.floor(originY / TILE_SIZE) - 2];
  const cols = Math.ceil(width / TILE_SIZE) + 5;
  const rows = Math.ceil(height / TILE_SIZE) + 5;
  const raw = terrainDepthGrid(map, "layeredRock", LAYERED_TILES, tx0 - 1, ty0 - 1, cols + 2, rows + 2);
  if (!raw.some((d) => d > 0)) return;
  // Soft depth: the mean of 3 x 3 tiles, and in between the four tiles around a place.
  const depth = new Float32Array(cols * rows);
  for (let j = 0; j < rows; j++) {
    for (let i = 0; i < cols; i++) {
      let sum = 0;
      for (let b = 0; b < 3; b++) for (let a = 0; a < 3; a++) sum += raw[(j + b) * (cols + 2) + i + a];
      depth[j * cols + i] = sum / 9;
    }
  }
  /** The height in layers at a place in the world. */
  const heightAt = (x: number, y: number): number => {
    const u = (x + 0.5) / TILE_SIZE - 0.5 - tx0;
    const v = (y + 0.5) / TILE_SIZE - 0.5 - ty0;
    const [i, j] = [Math.floor(u), Math.floor(v)];
    const k = j * cols + i;
    const upper = depth[k] + (depth[k + 1] - depth[k]) * (u - i);
    const lower = depth[k + cols] + (depth[k + cols + 1] - depth[k + cols]) * (u - i);
    const deep = upper + (lower - upper) * (v - j);
    const flat = 5.55 + noise(x, y, 40, 1521) * 0.3;
    if (deep > LAYERED_TILES - 0.05) return flat;
    const rough = 1 - (deep * TILE_SIZE) / 74;
    return Math.max(0, Math.min(flat, (deep * TILE_SIZE) / 11 + 0.35 + noise(x, y, 34, 1522) * 1.5 * rough + noise(x, y, 9, 1523) * 0.4 * rough));
  };
  // Each height is needed up to five times.
  const wide = width + 2 * STEP;
  const known = new Float32Array(wide * (height + 2 * STEP)).fill(-1);
  const heightOf = (lx: number, ly: number): number => {
    const k = (ly + STEP) * wide + lx + STEP;
    if (known[k] < 0) known[k] = heightAt(originX + lx, originY + ly);
    return known[k];
  };
  for (let ly = 0; ly < height; ly++) {
    for (let lx = 0; lx < width; lx++) {
      const [x, y] = [originX + lx, originY + ly];
      if (terrainAt(map, Math.floor(x / TILE_SIZE), Math.floor(y / TILE_SIZE)) !== "layeredRock") continue;
      const h = heightOf(lx, ly);
      const layer = Math.floor(h);
      const above = h - layer;
      let light = 1.03 + noise(x, y, 26, 1524) * 0.16;
      if (above < 0.3) {
        // The edge of a layer: lit where it faces the upper left.
        const dx = heightOf(lx + STEP, ly) - heightOf(lx - STEP, ly);
        const dy = heightOf(lx, ly + STEP) - heightOf(lx, ly - STEP);
        light = 1 + ((dx + dy) / (Math.hypot(dx, dy) * Math.SQRT2 || 1)) * 0.42 * (1 - above / 0.5);
      }
      const color = shade(LAYERS[layer % LAYERS.length], (0.84 + layer * 0.035) * light * grain(x, y, 0.1, 1525));
      const k = (ly * width + lx) * 4;
      for (let c = 0; c < 3; c++) pixels[k + c] = color[c];
    }
  }
}

const CRACK = hexToRgb("#4d382c");
const CRACK_CELL = 60;
const CRACK_REACH = 40;
const CRACK_LOOKS = 24;
const cracks: Stamp[] = [];
function crack(look: number): Stamp {
  const s = new Stamp(CRACK_REACH);
  const r = (n: number) => hash2(n, look, 1531);
  let [x, y, angle] = [0, 0, r(1) * 2 * Math.PI];
  for (let k = 0; k < 6; k++) {
    angle += (r(k + 2) - 0.5) * 1.4;
    const [u, v] = [x + Math.cos(angle) * 6, y + Math.sin(angle) * 6];
    s.line([x, y, u, v], 1.3, 1, CRACK, 0.7);
    [x, y] = [u, v];
  }
  return s;
}
/** The layered rock throws its shadow this far to the lower right. */
const SHADOW_OFFSET = 9;
/** The cracks in the flat top of layered rock, and its shadow on the terrain next to it. */
export function drawLayeredRockDetails(map: GameMap, chunk: ChunkPixels, originX: number, originY: number): void {
  const rock = (x: number, y: number) => terrainAt(map, Math.floor(x / TILE_SIZE), Math.floor(y / TILE_SIZE)) === "layeredRock";
  for (let cy = Math.floor((originY - CRACK_REACH) / CRACK_CELL); cy * CRACK_CELL < originY + chunk.height + CRACK_REACH; cy++) {
    for (let cx = Math.floor((originX - CRACK_REACH) / CRACK_CELL); cx * CRACK_CELL < originX + chunk.width + CRACK_REACH; cx++) {
      const r = (n: number) => hash2(cx, cy, 1540 + n);
      if (r(0) > 0.5) continue;
      const [x, y] = [Math.floor((cx + r(1)) * CRACK_CELL), Math.floor((cy + r(2)) * CRACK_CELL)];
      if (![-1, 0, 1].every((b) => [-1, 0, 1].every((a) => rock(x + a * CRACK_REACH, y + b * CRACK_REACH)))) continue;
      const look = Math.floor(r(3) * CRACK_LOOKS);
      (cracks[look] ??= crack(look)).drawOn(chunk, originX, originY, x, y);
    }
  }
  drawShadow(map, chunk, originX, originY, "layeredRock", SHADOW_OFFSET, 0.62);
}
