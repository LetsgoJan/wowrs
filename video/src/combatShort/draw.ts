import { COMBAT_STYLES, ELEMENT_COLORS, elementCircle, type CombatStyle, type Element } from "@prymoris/shared";
import { spring } from "remotion";
import { drawSymbolStone } from "../../../packages/client/src/altars";
import { drawStyleIcon } from "../../../packages/client/src/styleIcons";

/** The shapes of the short, with the icons of the game. Everything follows from the time, as frames are drawn in any order. */

export type Ctx = CanvasRenderingContext2D;
export interface Point { x: number; y: number }

export const GOLD = "#e8c467";
export const GOOD = "#8ed46a";
export const BAD = "#ff5a4a";
export const HEAVY = '"Arial Black", "Arial Bold", sans-serif';

export const clamp01 = (v: number) => Math.max(0, Math.min(1, v));
/** 0 before `from`, 1 after `to`, smooth in between. */
export function ramp(t: number, from: number, to: number): number {
  const v = clamp01((t - from) / (to - from));
  return v * v * (3 - 2 * v);
}
export const mix = (a: number, b: number, v: number) => a + (b - a) * v;
/** From 0 to 1 with a bounce, from `at` on. */
export function pop(t: number, at: number, damping = 12): number {
  return t <= at ? 0 : spring({ frame: (t - at) * 60, fps: 60, config: { damping, stiffness: 190, mass: 0.7 } });
}
/** 1 at `at`, gone after `seconds`. */
export const fadeAfter = (t: number, at: number, seconds: number) => (t < at ? 0 : clamp01(1 - (t - at) / seconds));
/** A fixed random number from 0 to 1. */
export function random(n: number): number {
  const v = Math.sin(n * 127.1 + 11.7) * 43758.5453;
  return v - Math.floor(v);
}

export function arrow(ctx: Ctx, from: Point, to: Point, gap: number, width: number): void {
  const a = Math.atan2(to.y - from.y, to.x - from.x);
  const [cos, sin] = [Math.cos(a), Math.sin(a)];
  const end = { x: to.x - cos * gap, y: to.y - sin * gap };
  const head = width * 3;
  ctx.strokeStyle = ctx.fillStyle = GOLD;
  ctx.lineWidth = width;
  ctx.beginPath();
  ctx.moveTo(from.x + cos * gap, from.y + sin * gap);
  ctx.lineTo(end.x - cos * head * 0.8, end.y - sin * head * 0.8);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(end.x, end.y);
  for (const turn of [-0.5, 0.5]) ctx.lineTo(end.x - Math.cos(a + turn) * head, end.y - Math.sin(a + turn) * head);
  ctx.closePath();
  ctx.fill();
}

export function styleDisc(ctx: Ctx, style: CombatStyle, x: number, y: number, radius: number, edge = "#a8946a"): void {
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, Math.PI * 2);
  ctx.fillStyle = "#33271d";
  ctx.fill();
  ctx.lineWidth = radius * 0.1;
  ctx.strokeStyle = edge;
  ctx.stroke();
  drawStyleIcon(ctx, style, x, y, radius * 1.45);
}

/** An element with a combat style: its stone, with the weapon on it. */
export function token(ctx: Ctx, element: Element | undefined, style: CombatStyle, x: number, y: number, radius: number): void {
  if (!element) return styleDisc(ctx, style, x, y, radius);
  glow(ctx, x, y, radius * 1.7, ELEMENT_COLORS[element], 0.75);
  drawSymbolStone(ctx, element, x - radius * 0.3, y, radius);
  styleDisc(ctx, style, x + radius * 0.72, y + radius * 0.32, radius * 0.7, GOLD);
}

/** Light that fades out; `color` as #rrggbb. */
export function glow(ctx: Ctx, x: number, y: number, radius: number, color: string, alpha: number): void {
  if (alpha <= 0 || radius <= 0) return;
  ctx.save();
  ctx.globalAlpha *= clamp01(alpha);
  const g = ctx.createRadialGradient(x, y, 0, x, y, radius);
  g.addColorStop(0, color);
  g.addColorStop(1, `${color}00`); // "transparent" is black: it would make the light grey
  ctx.fillStyle = g;
  ctx.fillRect(x - radius, y - radius, radius * 2, radius * 2);
  ctx.restore();
}

/** Places on a circle, the first at the top, turned by `turn`; what stands on them stays upright. */
function places(count: number, ring: number, turn: number): Point[] {
  return Array.from({ length: count }, (_, i) => {
    const a = (i / count) * Math.PI * 2 - Math.PI / 2 + turn;
    return { x: Math.cos(a) * ring, y: Math.sin(a) * ring };
  });
}

/** Which of `count` arrows lights up now: they run around one by one. */
const lit = (t: number, count: number, i: number) => Math.floor(t * 9) % count === i;

function wheel(ctx: Ctx, at: readonly Point[], t: number, gap: number, width: number, running: number): void {
  at.forEach((p, i) => {
    ctx.save();
    const on = lit(t, at.length, i) ? running : 0;
    if (on > 0) {
      ctx.shadowColor = "#fff0b0";
      ctx.shadowBlur = 40 * on;
    }
    arrow(ctx, p, at[(i + 1) % at.length], gap, width * (1 + 0.35 * on));
    ctx.restore();
  });
}

export function triangle(ctx: Ctx, t: number, ring: number, turn: number, running: number): void {
  const at = places(COMBAT_STYLES.length, ring, turn);
  const disc = ring * 0.36;
  wheel(ctx, at, t, disc * 1.2, ring * 0.06, running);
  COMBAT_STYLES.forEach((style, i) => styleDisc(ctx, style, at[i].x, at[i].y, disc));
}

export function elements(ctx: Ctx, t: number, ring: number, turn: number, running: number): void {
  const circle = elementCircle();
  const at = places(circle.length, ring, turn);
  const stone = ring * 0.25;
  wheel(ctx, at, t, stone * 1.2, ring * 0.04, running);
  circle.forEach((element, i) => drawSymbolStone(ctx, element, at[i].x, at[i].y, stone));
}

/** Sparks that fly out of (x, y) from `at` on. */
export function sparks(ctx: Ctx, t: number, at: number, x: number, y: number, count: number, reach: number, colors: readonly string[]): void {
  const seconds = 0.8;
  const v = (t - at) / seconds;
  if (v <= 0 || v >= 1) return;
  const out = 1 - (1 - v) ** 3;
  ctx.save();
  ctx.lineCap = "round";
  for (let i = 0; i < count; i++) {
    const a = random(i) * Math.PI * 2;
    const far = reach * (0.35 + 0.65 * random(i + 500)) * out;
    const tail = reach * 0.12 * (1 - v);
    ctx.globalAlpha = 1 - v;
    ctx.strokeStyle = colors[i % colors.length];
    ctx.lineWidth = 4 + 9 * random(i + 900) * (1 - v);
    ctx.beginPath();
    ctx.moveTo(x + Math.cos(a) * far, y + Math.sin(a) * far);
    ctx.lineTo(x + Math.cos(a) * (far + tail), y + Math.sin(a) * (far + tail));
    ctx.stroke();
  }
  ctx.restore();
}

export function shockRing(ctx: Ctx, t: number, at: number, x: number, y: number, reach: number): void {
  const v = (t - at) / 0.6;
  if (v <= 0 || v >= 1) return;
  ctx.save();
  ctx.globalAlpha = (1 - v) * 0.9;
  ctx.strokeStyle = "#fff3c4";
  ctx.lineWidth = 36 * (1 - v) + 2;
  ctx.beginPath();
  ctx.arc(x, y, reach * (1 - (1 - v) ** 3), 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
}

/** Moves the picture a little for a hit at `at`. */
export function shake(ctx: Ctx, t: number, at: number, strength: number): void {
  const left = fadeAfter(t, at, 0.4) ** 2;
  if (left > 0) ctx.translate(Math.sin(t * 95) * strength * left, Math.cos(t * 77) * strength * left);
}

/** Big text with a black edge, readable on every background, around (x, y). */
export function bigText(ctx: Ctx, text: string, x: number, y: number, size: number, color: string, scale = 1, align: CanvasTextAlign = "center"): void {
  if (scale <= 0.01) return;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  ctx.font = `900 ${size}px ${HEAVY}`;
  ctx.textAlign = align;
  ctx.textBaseline = "middle";
  ctx.lineJoin = "round";
  ctx.lineWidth = size * 0.2;
  ctx.strokeStyle = "#0b0d16";
  ctx.strokeText(text, 0, size * 0.05);
  ctx.fillStyle = color;
  ctx.fillText(text, 0, 0);
  ctx.restore();
}
