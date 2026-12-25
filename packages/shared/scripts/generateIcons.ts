/**
 * Draws the icon of the game (a flame, as of the torches on the title screen, in a golden ring on the night) in the sizes that phones ask for, to
 * packages/client/public. Run with: npm run generate:icons -w @prymoris/shared.
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { PNG } from "pngjs";

type Color = readonly [number, number, number];

const NIGHT: Color = [11, 12, 24];
const DUSK: Color = [58, 30, 34];
const GOLD: Color = [232, 196, 103];
const GOLD_DARK: Color = [138, 100, 32];
/** The three flames inside each other: how big, how high the middle of the bottom is, and the color. */
const FLAMES: readonly { size: number; bottom: number; color: Color }[] = [
  { size: 0.15, bottom: 0.1, color: [226, 74, 24] },
  { size: 0.105, bottom: 0.13, color: [255, 154, 38] },
  { size: 0.06, bottom: 0.16, color: [255, 236, 150] },
];
/** Android cuts the icon to a circle or another shape: everything is within 40% of the middle. */
const RING = { inside: 0.325, outside: 0.375 };
/** Points per pixel in each direction, for smooth edges. */
const SAMPLES = 4;

/** A round bottom that narrows to a point, a bit bent. */
function inFlame(x: number, y: number, size: number, bottom: number): boolean {
  const up = (bottom - y) / size;
  if (up <= 0) return Math.hypot(x, y - bottom) <= size;
  const height = 2.3;
  if (up >= height) return false;
  const t = up / height;
  const bend = 0.35 * size * Math.sin(t * Math.PI * 1.5);
  return Math.abs(x - bend) <= size * (1 - t) ** 0.9 * (1 + 0.35 * t);
}

/** The color at a place in the icon; the middle is 0, the edges are -0.5 and 0.5. */
function colorAt(x: number, y: number): Color {
  const distance = Math.hypot(x, y);
  if (distance > RING.inside && distance <= RING.outside) return distance > RING.outside - 0.012 || distance < RING.inside + 0.012 ? GOLD_DARK : GOLD;
  if (distance <= RING.inside) {
    for (const { size, bottom, color } of [...FLAMES].reverse()) if (inFlame(x, y, size, bottom)) return color;
  }
  const glow = Math.max(0, 1 - distance / 0.34);
  return [0, 1, 2].map((i) => NIGHT[i] + (DUSK[i] - NIGHT[i]) * glow) as unknown as Color;
}

function icon(size: number): Buffer {
  const png = new PNG({ width: size, height: size });
  for (let py = 0; py < size; py++) {
    for (let px = 0; px < size; px++) {
      const sum = [0, 0, 0];
      for (let s = 0; s < SAMPLES * SAMPLES; s++) {
        const x = (px + ((s % SAMPLES) + 0.5) / SAMPLES) / size - 0.5;
        const y = (py + (Math.floor(s / SAMPLES) + 0.5) / SAMPLES) / size - 0.5;
        colorAt(x, y).forEach((c, i) => (sum[i] += c));
      }
      const at = (py * size + px) * 4;
      sum.forEach((c, i) => (png.data[at + i] = Math.round(c / SAMPLES ** 2)));
      png.data[at + 3] = 255;
    }
  }
  return PNG.sync.write(png);
}

const folder = fileURLToPath(new URL("../../client/public/", import.meta.url));
mkdirSync(folder, { recursive: true });
for (const size of [180, 192, 512]) writeFileSync(`${folder}icon-${size}.png`, icon(size));
