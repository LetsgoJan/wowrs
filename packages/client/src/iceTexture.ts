import { TILE_SIZE } from "@prymoris/shared";
import { hash2 } from "./grassTexture";
import { valueNoise } from "./rockTexture";
import { hexToRgb, setPixel, type TilePainter } from "./terrainChunks";

/**
 * The frozen lake: pale blue ice with darker patches where the ice is clear and the deep water
 * shows, white frosty streaks, and thin cracks that wander over the ice. Walkable, so it is drawn
 * flat and stays within its tiles.
 */

export const ICE_COLOR = "#bfe6f0";
const DEEP_ICE_COLOR = hexToRgb("#6fa9c4");
const FROST_COLOR = hexToRgb("#f4fbff");
const CRACK_COLOR = hexToRgb("#5a8aa3");

/** Width of the cracks, as a band of the noise around 0. */
const CRACK_WIDTH = 0.012;

const mix = (a: number[], b: number[], t: number) => a.map((v, i) => v + (b[i] - v) * t) as [number, number, number];

/** Is world pixel (x, y) on a crack? Two sets of wandering lines where a smooth noise crosses 0. */
export function isIceCrack(x: number, y: number): boolean {
  return Math.abs(valueNoise(x, y, 90, 951).v) < CRACK_WIDTH || Math.abs(valueNoise(x + 37, y - 11, 55, 952).v) < CRACK_WIDTH * 0.8;
}

/** Color of the ice at world pixel (x, y). */
export function iceColor(x: number, y: number): [number, number, number] {
  if (isIceCrack(x, y)) return CRACK_COLOR;
  const base = hexToRgb(ICE_COLOR);
  // Clear ice: big soft patches where the deep water shows through.
  const deep = Math.max(0, valueNoise(x, y, 70, 953).v) * 0.55;
  let color = mix(base, DEEP_ICE_COLOR, deep);
  // Frost: white streaks blown in one direction.
  const streak = valueNoise(x * 0.35 + y * 0.9, y * 0.35 - x * 0.2, 14, 954).v;
  if (streak > 0.35) color = mix(color, FROST_COLOR, Math.min(1, (streak - 0.35) * 2.5));
  const grain = 1 + (hash2(x, y, 955) - 0.5) * 0.03;
  return color.map((v) => v * grain) as [number, number, number];
}

/** Paints a tile of the frozen lake. */
export const frozenLakePainter: TilePainter = (_map, tileX, tileY, chunk, px0, py0) => {
  for (let ly = 0; ly < TILE_SIZE; ly++) {
    for (let lx = 0; lx < TILE_SIZE; lx++) {
      setPixel(chunk, px0 + lx, py0 + ly, ...iceColor(tileX * TILE_SIZE + lx, tileY * TILE_SIZE + ly));
    }
  }
};
