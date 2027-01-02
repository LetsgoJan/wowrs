import { BALL_RADIUS } from "@prymoris/shared";
import { drawFigure, PLAYER_OUTLINE } from "../../../packages/client/src/figure";
import { Pen } from "../../../packages/client/src/scenery/pen";
import { clamp01, mix, random, type Ctx, type Point } from "../shorts/draw";

/** What the scenes are built with: people that walk, a desk seen from above, drawings by hand and letters. */

export const ANTON = "Anton";
export const MARKER = "Permanent Marker";

/** Big words about the real world; the game has its own letters (bigText of the shorts). */
export function big(ctx: Ctx, text: string, x: number, y: number, size: number, color: string, scale = 1, font = ANTON): void {
  if (scale <= 0) return;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  ctx.font = `400 ${size}px "${font}"`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.lineJoin = "round";
  ctx.lineWidth = size * 0.16;
  ctx.strokeStyle = "#0b0d16";
  ctx.strokeText(text, 0, 0);
  ctx.fillStyle = color;
  ctx.fillText(text, 0, 0);
  ctx.restore();
}

/** A player of the game. */
export function walker(ctx: Ctx, x: number, y: number, size: number, angle: number, color = "#4caf50"): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(size, size);
  ctx.fillStyle = "rgba(20, 16, 8, 0.3)";
  ctx.beginPath();
  ctx.ellipse(2, 3, BALL_RADIUS * 1.1, BALL_RADIUS, 0, 0, Math.PI * 2);
  ctx.fill();
  drawFigure(ctx, 0, 0, angle, color, PLAYER_OUTLINE, 0, null);
  ctx.restore();
}
/** A way over the ground, with round corners, that is walked at one speed. */
export type Way = readonly (readonly [x: number, y: number])[];
function onWay(way: Way, far: number): Point {
  let left = Math.max(0, far);
  for (let i = 1; i < way.length; i++) {
    const [[ax, ay], [bx, by]] = [way[i - 1], way[i]];
    const long = Math.hypot(bx - ax, by - ay);
    if (left <= long || i === way.length - 1) {
      const v = Math.min(1, left / long);
      return { x: mix(ax, bx, v), y: mix(ay, by, v) };
    }
    left -= long;
  }
  return { x: way[0][0], y: way[0][1] };
}
/** Somebody who walks along `way`: `far` is how far already. It looks where it goes. */
export function walk(ctx: Ctx, way: Way, far: number, size: number, color: string): void {
  // The mean of a piece of the way rounds its corners.
  const near = (at: number) => {
    const points = [-2, -1, 0, 1, 2].map((i) => onWay(way, at + i * 7 * size));
    return { x: points.reduce((sum, p) => sum + p.x, 0) / 5, y: points.reduce((sum, p) => sum + p.y, 0) / 5 };
  };
  const [here, next] = [near(far), near(far + 4)];
  walker(ctx, here.x, here.y, size, Math.atan2(next.y - here.y, next.x - here.x), color);
}
/** Points on a circle, for a way around something. */
export const bow = (x: number, y: number, r: number, from: number, to: number, count = 12): Way =>
  Array.from({ length: count + 1 }, (_, i) => {
    const a = mix(from, to, i / count);
    return [x + Math.cos(a) * r, y + Math.sin(a) * r] as const;
  });

/** Places in the pictures of the game are measured at a third of the size. */
const thrice = (way: Way): Way => way.map(([x, y]) => [x * 3, y * 3] as const);
const PI = Math.PI;
export const TOWN_WAYS: readonly Way[] = [
  thrice([[0, 158], [196, 158], ...bow(282, 161, 86, PI, PI * 2), [470, 156], [640, 156]]),
  thrice([[284, -10], [284, 74], ...bow(282, 161, 86, -PI / 2, PI / 2), [285, 360]]),
  thrice([[285, 365], [285, 250], ...bow(282, 161, 86, PI / 2, PI), [90, 158], [0, 160]]),
];
export const PLACE_WAYS: Record<string, readonly Way[]> = {
  nest: [thrice([[300, 330], [318, 225], [385, 222], [398, 165], [350, 105], [330, 20]]), thrice([[470, 90], [395, 105], [385, 225], [320, 240], [330, 320]])],
  crystal: [thrice([[460, -10], [500, 120], [495, 220], [455, 300], [300, 345]]), thrice([[640, 130], [545, 150], [500, 220], [470, 340]])],
  pirates: [thrice([[640, 212], [428, 212], [385, 170], [300, 182], [165, 150], [128, 100], [88, -5]]), thrice([[88, 0], [128, 100], [165, 150], [290, 182], [310, 190]])],
  titans: [thrice(bow(327, 185, 104, 2.6, 5.4)), thrice(bow(327, 185, 104, -0.5, 1.9))],
  village: [thrice([[470, 335], [400, 290], [320, 312], [190, 300], [150, 265]]), thrice([[180, 320], [330, 318], [420, 300]])],
  windmill: [thrice([[15, 340], [70, 200], [235, 205], [300, 290], [318, 365]]), thrice([[570, 60], [500, 150], [425, 208], [300, 212], [235, 205], [90, 205]])],
};

/** A desk from above, as the game would draw it: a laptop with code, hands that type, and mugs that pile up. */
export function desk(ctx: Ctx, w: number, h: number, t: number, { mugs = 0, typing = 1, angry = 0, screen }: { mugs?: number; typing?: number; angry?: number; screen?: (ctx: Ctx, w: number, h: number) => void }): void {
  ctx.save();
  ctx.fillStyle = "#3d4a5c";
  ctx.fillRect(0, 0, w, h);
  const s = h / 270;
  ctx.translate(w / 2, h / 2);
  ctx.scale(s, s);
  const p = new Pen(ctx, 0, s);
  // The desk, of four planks.
  p.high(8).box(0, -22, 400, 190, "#8a5a34", 0, 0.1).high(0);
  for (let i = 0; i < 4; i++) {
    p.box(0, -93.5 + i * 47.5, 396, 45, ["#9c6a3f", "#94633a", "#a06e43", "#966539"][i], 0, 0.06);
    for (let n = 0; n < 7; n++) p.line([-180 + ((n * 67 + i * 31) % 330), -104 + i * 47.5 + ((n * 13) % 30), -140 + ((n * 67 + i * 31) % 330), -103 + i * 47.5 + ((n * 13) % 30)], 0.7, "rgba(60, 34, 14, 0.35)");
  }
  // A plant, a notebook with a pencil, and the mouse.
  p.high(5).disc(-160, -78, 17, "#a5563a").high(0).disc(-160, -78, 13, "#3a2818");
  for (let i = 0; i < 9; i++) p.high(5).horn(-160, -78, -160 + Math.cos(i * 0.7) * 25, -78 + Math.sin(i * 0.7) * 25, 8, 1, i % 2 ? "#4f9a4a" : "#3c7d3c", 4);
  p.high(3).box(-142, 15, 52, 68, "#f1e7cf", -0.12, 0.05).high(0);
  for (let i = 0; i < 7; i++) p.line([-160 + i, -10 + i * 8, -122 + i, -14.5 + i * 8], 0.8, "rgba(60, 80, 120, 0.5)");
  p.high(2).rod([-122, 48, -100, 8], 3.4, "#e0a93a");
  p.high(4).oval(92, 22, 9, 13, "#2b2f38", 0, 0.3).high(0).line([92, 10, 92, 19], 1, "#0d0f14");
  // The laptop: the screen leans back, so it is seen from above too.
  p.high(6).box(0, -52, 152, 92, "#20242e", 0, 0.1).high(0);
  ctx.save();
  ctx.beginPath();
  ctx.rect(-71, -93, 142, 82);
  ctx.clip();
  ctx.translate(-71, -93);
  ctx.fillStyle = "#1e2230";
  ctx.fillRect(0, 0, 142, 82);
  if (screen) screen(ctx, 142, 82);
  else {
    for (let i = 0; i < 12; i++) {
      const line = i + Math.floor(t * 3 * typing);
      const long = 24 + random(line) * 76;
      const grows = i === 11 ? (t * 3 * typing) % 1 : 1;
      ctx.fillStyle = ["#8fb8ff", "#c6e48b", "#dfe4f2", "#e8c467"][line % 4];
      ctx.fillRect(7 + (line % 3) * 7, 5 + i * 6.3, long * grows, 2.6);
    }
  }
  ctx.restore();
  p.high(5).box(0, 24, 152, 52, "#aeb4c0", 0, 0.1).high(0);
  for (let row = 0; row < 4; row++) for (let n = 0; n < 13; n++) p.box(-62 + n * 10.3, 6 + row * 8.5, 8.4, 6.6, "#2c313c", 0, 0.05);
  p.box(0, 43, 40, 9, "#9aa1ae", 0, 0.05);
  // Mugs, one for every year.
  for (let i = 0; i < Math.floor(mugs); i++) {
    const [x, y] = [122 + (i % 2) * 36, -92 + Math.floor(i / 2) * 34];
    const color = ["#e5e5e5", "#c0392b", "#3f6fb5", "#3f9a5a", "#e8c467", "#8e5bb0", "#d9803a", "#37a0a0"][i % 8];
    p.high(5).oval(x + 14, y, 5, 4, color).disc(x, y, 12, color).high(0).disc(x, y, 9, "#3a2012");
    p.oval(x - 2, y - 2, 4, 2, "#5b3520");
  }
  // Who sits there: shoulders, arms, hands on the keys and a head.
  const jump = (i: number) => (typing > 0 ? Math.max(0, Math.sin(t * 17 * typing + i * 2.4)) * 3.4 : 0);
  const jolt = angry * Math.sin(t * 60) * 1.4;
  p.high(6).oval(jolt, 100, 56, 27, "#3f9a5a", 0, 0.2);
  for (const side of [-1, 1]) {
    const hand = { x: side * 24 + Math.sin(t * 6 + side) * 5 * typing, y: 27 - jump(side) };
    p.high(6).rod([side * 47 + jolt, 92, side * 46, 60, hand.x + side * 4, hand.y + 10], 17, "#3f9a5a");
    p.high(3).ball(hand.x, hand.y, 9.5, "#f1c27d");
    for (let f = 0; f < 4; f++) p.high(1).rod([hand.x - 6 + f * 4, hand.y - 5, hand.x - 7 + f * 4.6, hand.y - 12 - jump(f + side * 3) * 0.7], 3.4, "#f1c27d");
  }
  const red = angry > 0 ? `#${[mix(241, 232, angry), mix(194, 74, angry), mix(125, 52, angry)].map((v) => Math.round(v).toString(16).padStart(2, "0")).join("")}` : "#f1c27d";
  p.high(7).ball(jolt, 97, 26, red).high(1);
  p.smooth([jolt - 26, 96, jolt - 20, 80, jolt, 74, jolt + 20, 80, jolt + 26, 96, jolt + 22, 116, jolt, 123, jolt - 22, 116], "#4a2f1b", 0.25).high(0);
  for (let i = 0; i < 9; i++) p.line([jolt - 18 + i * 4.5, 82 + Math.abs(i - 4), jolt - 15 + i * 3.8, 114 - Math.abs(i - 4)], 1, "rgba(20, 10, 4, 0.45)");
  // Steam of who is angry.
  if (angry > 0) for (let i = 0; i < 10; i++) {
    const v = (t * 1.6 + i / 10) % 1;
    const side = i % 2 ? 1 : -1;
    ctx.fillStyle = `rgba(255, 255, 255, ${0.75 * (1 - v) * angry})`;
    ctx.beginPath();
    ctx.arc(jolt + side * (28 + v * 46), 92 - v * 24 + Math.sin(i * 3) * 5, 4 + v * 10, 0, PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

/** Drawings by hand, in lines from 0 to 100. */
const DOODLES: readonly (readonly string[])[] = [
  ["M50 88C28 88 22 70 26 52C30 36 70 36 74 52C78 70 72 88 50 88", "M30 46L27 24L42 38M70 46L73 24L58 38", "M40 56L40 57M60 56L60 57", "M46 65L54 65L50 69ZM50 69Q45 76 41 72M50 69Q55 76 59 72", "M36 66L16 62M36 70L16 73M64 66L84 62M64 70L84 73"],
  ["M22 48L22 88L78 88L78 48", "M14 50L50 18L86 50", "M43 88L43 64L57 64L57 88", "M29 56L38 56L38 66L29 66ZM62 56L71 56L71 66L62 66Z", "M66 32L66 20L74 20L74 39"],
  ["M50 92L50 50", "M50 50C36 62 24 44 36 36C26 24 44 14 50 26C56 14 74 24 64 36C76 44 64 62 50 50", "M44 38C44 30 56 30 56 38C56 46 44 46 44 38", "M50 78C38 78 34 70 32 64C42 64 48 70 50 78M50 84C62 84 66 76 68 70C58 70 52 76 50 84"],
  ["M12 52C30 26 62 28 76 50C62 74 30 76 12 52", "M76 50L92 34L90 68Z", "M28 47L28 48", "M40 38Q48 51 40 64M52 38Q60 51 52 64", "M22 58Q27 62 32 58"],
  ["M50 30C38 30 38 12 50 12C62 12 62 30 50 30", "M50 30L50 64", "M50 40L28 54M50 40L72 50", "M50 64L36 90M50 64L64 90", "M45 20L45 21M55 20L55 21M45 25Q50 29 55 25"],
];
const DOODLE_PATHS = DOODLES.map((lines) => lines.map((line) => new Path2D(line)));
export const DOODLE_COUNT = DOODLES.length;
/** A drawing, as far as it is (0 to 1), in a square of `size`. */
export function doodle(ctx: Ctx, which: number, x: number, y: number, size: number, done = 1, color = "#2b2b33"): void {
  const lines = DOODLE_PATHS[which % DOODLE_COUNT];
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(size / 100, size / 100);
  ctx.lineWidth = 2.6;
  ctx.lineCap = ctx.lineJoin = "round";
  ctx.strokeStyle = color;
  lines.forEach((line, i) => {
    const v = clamp01(done * lines.length - i);
    if (v <= 0) return;
    ctx.setLineDash([v * 260, 1000]);
    ctx.stroke(line);
  });
  ctx.restore();
}
