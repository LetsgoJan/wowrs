import { TILE_SIZE, terrainAt, type GameMap } from "@prymoris/shared";
import { nearest, painter, piecesNear } from "./fireTexture";
import { hash2 } from "./grassTexture";
import { drawRelief, drawShadow, valueNoise, type ReliefStyle } from "./rockTexture";
import { BLACK, Stamp, blend, shade } from "./stamps";
import { hexToRgb, type ChunkPixels } from "./terrainChunks";

/**
 * The land of Frostpeak besides its snow and mountains (snowTexture.ts) and its ice (iceTexture.ts): tundra to walk on, and the
 * icefall, broken walls of glacier ice that block. The snowy pines are in woodTexture.ts. Everything is derived from the position.
 */

/** The colors of the low-detail map: roughly what the terrains look like from far away. */
export const TUNDRA_COLOR = "#827a66";
export const ICEFALL_COLOR = "#a9cbd9";

type Random = (n: number) => number;
const noise = (x: number, y: number, size: number, seed: number) => valueNoise(x, y, size, seed).v;
const grain = (x: number, y: number, amount: number, seed: number) => 1 + (hash2(x, y, seed) - 0.5) * amount;

/** Above SNOW_FROM a patch of old snow lies on the tundra. */
const snowAt = (x: number, y: number) => noise(x, y, 34, 1401) + noise(x, y, 11, 1402) * 0.45;
const SNOW_FROM = 0.33;

const [OLIVE, RED_BROWN, GREY_GREEN, OLD_SNOW] = ["#7a7556", "#7f6350", "#6d765f", "#e6ebef"].map(hexToRgb);
/** Low moss and heather in dull green and red-brown, with patches of old snow. */
export const tundraPainter = () =>
  painter(() => (x, y) => {
    const spot = (noise(x, y, 25, 1403) + noise(x, y, 8, 1404) * 0.5) * 1.9;
    const snow = snowAt(x, y);
    const { dx, dy } = valueNoise(x, y, 7, 1405);
    const ground = shade(blend(OLIVE, spot > 0 ? RED_BROWN : GREY_GREEN, Math.abs(spot)), 1 - (dx + dy) * 0.6);
    return shade(blend(ground, OLD_SNOW, (snow - SNOW_FROM) * 7), grain(x, y, snow > 0.36 ? 0.03 : 0.18, 1406));
  });

/** Small plants and stones do not stand in the snow. */
export const tundraIsBare = (x: number, y: number) => snowAt(x, y) < 0.2;

const [PEBBLE, BERRY, BUD] = ["#8b8d8e", "#a33f38", "#d6d3bd"].map(hexToRgb);
export function tundraStone(r: Random): Stamp {
  const s = new Stamp(8);
  const radius = 2 + r(1) * 2.4;
  s.disc(1, 1.4, radius, BLACK, 0.22);
  s.shape(0, 0, radius + 1, (a) => radius * (1 + 0.15 * Math.sin(a * 3 + r(2) * 6)), (dx, dy) => shade(PEBBLE, 1.05 - (dx + dy) * 0.05));
  return s;
}
export function tundraBerry(r: Random): Stamp {
  const s = new Stamp(3);
  s.disc(0, 0, 1.1, r(1) < 0.5 ? BERRY : BUD);
  return s;
}

const BLOCK_SIZE = 32;
const [ICE_DARK, ICE_LIGHT, CREVICE, RIM] = ["#8db6c9", "#e3eff4", "#2f6f8f", "#f6fbfd"].map(hexToRgb);
/** Blocks of ice that each lean in their own direction, with deep blue cracks between them. */
export const icefallPainter = () =>
  painter((left, top) => {
    const blocks = piecesNear(left, top, TILE_SIZE, 9, BLOCK_SIZE, 0.95, 1411);
    return (x, y) => {
      const [u, v] = [x + noise(x, y, 24, 1414) * 9, y + noise(x, y, 24, 1415) * 9];
      const { piece, gap, side } = nearest(blocks, u, v);
      const turn = piece.id * 2 * Math.PI;
      const along = ((u - piece.x) * Math.cos(turn) + (v - piece.y) * Math.sin(turn)) / 22;
      let color = blend(ICE_DARK, ICE_LIGHT, 0.55 - ((Math.cos(turn) + Math.sin(turn)) / Math.SQRT2) * 0.33 + along * 0.22);
      if ((u - piece.x) * Math.sin(turn * 3) - (v - piece.y) * Math.cos(turn * 3) > 3) color = shade(color, 0.9);
      if (gap < 3.2) color = side < 0 ? blend(color, RIM, 0.75) : blend(CREVICE, color, gap / 4.2);
      return shade(color, grain(x, y, 0.03, 1416));
    };
  });

const WALL = hexToRgb("#3f7d9b");
const TOP_SNOW = hexToRgb("#e9eff4");
const ICEFALL_RELIEF: ReliefStyle = {
  terrain: "icefall",
  reliefTiles: 2,
  bumps: [{ height: 0.5, cell: 46, seed: 1421, angle: 0.7 }],
  light: 0.42,
  tint: (pixels, k, x, y, h) => {
    // The foot of the wall is darker blue, and snow lies here and there on top.
    const foot = Math.max(0, Math.min(1, (0.9 - h) / 0.6)) * 0.55;
    const snow = h > 1.2 ? Math.max(0, Math.min(1, (noise(x, y, 58, 1422) + noise(x, y, 15, 1423) * 0.4 - 0.3) * 14)) : 0;
    const [to, t] = snow > 0 ? [TOP_SNOW, snow] : [WALL, foot];
    for (let c = 0; c < 3; c++) pixels[k + c] += (to[c] - pixels[k + c]) * t;
  },
};
/** The icefall throws its shadow this far to the lower right. */
const SHADOW_OFFSET = 7;

function icefallNear(map: GameMap, chunk: ChunkPixels, originX: number, originY: number): boolean {
  const tile = (v: number) => Math.floor(v / TILE_SIZE);
  for (let ty = tile(originY) - 2; ty <= tile(originY + chunk.height) + 2; ty++) {
    for (let tx = tile(originX) - 2; tx <= tile(originX + chunk.width) + 2; tx++) if (terrainAt(map, tx, ty) === "icefall") return true;
  }
  return false;
}
/** Makes the ice of the icefall a raised mass, on its own tiles only. */
export function drawIcefallRelief(map: GameMap, chunk: ChunkPixels, originX: number, originY: number): void {
  if (icefallNear(map, chunk, originX, originY)) drawRelief(map, chunk, originX, originY, ICEFALL_RELIEF);
}
/** The shadow of the icefall on the terrain next to it. */
export function drawIcefallShadow(map: GameMap, chunk: ChunkPixels, originX: number, originY: number): void {
  if (icefallNear(map, chunk, originX, originY)) drawShadow(map, chunk, originX, originY, "icefall", SHADOW_OFFSET, 0.68);
}
