/**
 * Simple shapes for the arenas of the solo bosses (see Solo bosses in docs/DESIGN.md). `paintOn` chooses what they are
 * drawn on; everything after it goes there.
 */

export type Points = readonly (readonly [number, number])[];
type Fill = string | CanvasGradient | null;

export const TAU = Math.PI * 2;
export const clamp = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v));
export const mix = (a: number, b: number, t: number) => a + (b - a) * t;
export const ease = (v: number) => {
  const u = clamp(v);
  return u * u * (3 - 2 * u);
};
/** From direction a towards b, the short way around. */
export const mixAngle = (a: number, b: number, t: number) => a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) * t;
/** Random numbers that are the same every time. */
export function dice(seed: number): () => number {
  let state = Math.max(1, Math.floor(seed) % 2147483647);
  return () => (state = (state * 16807) % 2147483647) / 2147483647;
}

export let c: CanvasRenderingContext2D;
export function paintOn(ctx: CanvasRenderingContext2D): void {
  c = ctx;
}

function finish(fill: Fill, line: string | null | undefined, w: number): void {
  if (fill) {
    c.fillStyle = fill;
    c.fill();
  }
  if (line) {
    c.lineWidth = w;
    c.strokeStyle = line;
    c.lineJoin = c.lineCap = "round";
    c.stroke();
  }
}
export function disc(x: number, y: number, r: number, fill: Fill, line?: string | null, w = 2): void {
  c.beginPath();
  c.arc(x, y, Math.max(0, r), 0, TAU);
  finish(fill, line, w);
}
export function oval(x: number, y: number, a: number, b: number, turn: number, fill: Fill, line?: string | null, w = 2): void {
  c.beginPath();
  c.ellipse(x, y, Math.max(0, a), Math.max(0, b), turn, 0, TAU);
  finish(fill, line, w);
}
export function shape(points: Points, fill: Fill, line?: string | null, w = 2, open = false): void {
  c.beginPath();
  points.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)));
  if (!open) c.closePath();
  finish(fill, line, w);
}
export const line = (points: Points, color: string, w: number) => shape(points, null, color, w, true);
export function arc(x: number, y: number, r: number, from: number, to: number, color: string, w: number): void {
  c.beginPath();
  c.arc(x, y, Math.max(0, r), from, to);
  finish(null, color, w);
}
/** A lump without a clear shape. */
export function rough(x: number, y: number, r: number, n: number, seed: number, fill: Fill, edge?: string | null, w = 2, sx = 1, sy = 1): void {
  const roll = dice(seed + 1);
  shape(Array.from({ length: n }, (_, i) => {
    const a = (i / n) * TAU;
    const d = r * (0.82 + roll() * 0.3);
    return [x + Math.cos(a) * d * sx, y + Math.sin(a) * d * sy] as const;
  }), fill, edge, w);
}
/** Light that fades out; `color` as #rrggbbaa. */
export function glow(x: number, y: number, r: number, color: string): void {
  if (r <= 0) return;
  const g = c.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, color);
  g.addColorStop(1, `${color.slice(0, 7)}00`);
  disc(x, y, r, g);
}
/** Draws around this place, turned and at this scale. */
export function at(x: number, y: number, turn: number, scale: number, draw: () => void): void {
  c.save();
  c.translate(x, y);
  c.rotate(turn);
  c.scale(scale, scale);
  draw();
  c.restore();
}
export function faint(alpha: number, draw: () => void): void {
  c.save();
  c.globalAlpha *= alpha;
  draw();
  c.restore();
}
/** Pieces that fly out; `u` from 0 to 1. */
export function burst(x: number, y: number, u: number, colors: readonly string[], n = 12, r = 80): void {
  if (u <= 0 || u >= 1) return;
  for (let i = 0; i < n; i++) {
    const a = i * 2.4;
    const d = r * u * (0.6 + ((i * 7) % 5) / 9);
    rough(x + Math.cos(a) * d, y + Math.sin(a) * d, (5 + (i % 4) * 3) * (1 - u) + 1, 6, i + 3, colors[i % colors.length], "#0006", 1);
  }
}
/** A flash of lightning from a to b, another one every moment. */
export function jag(a: readonly [number, number], b: readonly [number, number], s: number, w = 5, color = "#fff59d"): void {
  const roll = dice(Math.floor(s * 22) * 31 + Math.floor(Math.abs(a[0])) + 7);
  const n = Math.max(3, Math.min(10, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / 28)));
  const points: [number, number][] = [[a[0], a[1]]];
  for (let i = 1; i < n; i++) points.push([mix(a[0], b[0], i / n) + (roll() - 0.5) * 22, mix(a[1], b[1], i / n) + (roll() - 0.5) * 22]);
  points.push([b[0], b[1]]);
  line(points, `${color}55`, w * 3.4);
  line(points, color, w);
  line(points, "#fff", w * 0.4);
}
/** Spots of these colors all over this part of the ground. */
export function dust(n: number, seed: number, colors: readonly string[], from: number, to: number, box: { x: number; y: number; w: number; h: number }): void {
  const roll = dice(seed);
  for (let i = 0; i < n; i++) rough(box.x + roll() * box.w, box.y + roll() * box.h, mix(from, to, roll()), 8, i + seed, colors[Math.floor(roll() * colors.length)]);
}

const RED = "#ff174433";
const FULL_RED = "#ff174455";
export const EDGE = "#ff5252";
/** A lane that is about to be hit; `k`: how far it is, 0 to 1. */
export function lane(x: number, y: number, a: number, l: number, w: number, k: number): void {
  at(x, y, a, 1, () => {
    c.fillStyle = RED;
    c.fillRect(0, -w, l, w * 2);
    c.fillStyle = FULL_RED;
    c.fillRect(0, -w, l * clamp(k), w * 2);
    c.strokeStyle = EDGE;
    c.lineWidth = 2;
    c.strokeRect(0, -w, l, w * 2);
  });
}
export function fan(x: number, y: number, r: number, a: number, half: number, k: number): void {
  const wedge = (radius: number) => {
    c.beginPath();
    c.moveTo(x, y);
    c.arc(x, y, radius, a - half, a + half);
    c.closePath();
  };
  wedge(r);
  finish(RED, EDGE, 2);
  wedge(r * clamp(k));
  finish(FULL_RED, null, 0);
}
export function round(x: number, y: number, r: number, k: number): void {
  disc(x, y, r, RED, EDGE, 2);
  disc(x, y, r * clamp(k), FULL_RED);
}
