import { BALL_RADIUS, ELEMENT_COLORS, type CombatStyle, type Element } from "@prymoris/shared";
import { drawFigure, PLAYER_OUTLINE } from "../../../packages/client/src/figure";
import { HEALTHBAR_HEIGHT, healthBarPlace } from "../../../packages/client/src/healthBar";
import { drawProjectiles } from "../../../packages/client/src/projectiles";
import { drawSwing } from "../../../packages/client/src/swings";
import { heldWeapon } from "../../../packages/client/src/weapons";
import { bigText, clamp01, fadeAfter, glow, pop, random, type Ctx, type Point } from "./draw";

/** Players of the game, their weapons and what they shoot, as told by a script instead of a server. */

/** A path through places at moments: smooth from each to the next. */
export type Path = readonly (readonly [t: number, x: number, y: number])[];
export function onPath(path: Path, t: number): Point {
  const next = path.findIndex((p) => p[0] > t);
  if (next === 0) return { x: path[0][1], y: path[0][2] };
  if (next < 0) return { x: path[path.length - 1][1], y: path[path.length - 1][2] };
  const [[t0, x0, y0], [t1, x1, y1]] = [path[next - 1], path[next]];
  const v = clamp01((t - t0) / (t1 - t0));
  const s = v * v * (3 - 2 * v);
  return { x: x0 + (x1 - x0) * s, y: y0 + (y1 - y0) * s };
}

export interface Shot {
  style: "ranged" | "magic";
  element: Element;
  from: Point;
  /** Where it hits, or where it is gone. */
  to: Point;
  at: number;
  until: number;
  hits: boolean;
}

/** As fast as in the game. */
const SPEED = { ranged: 700, magic: 300 };
/** Half of the target and of the projectile: it stops at the edge. */
const EDGE = { ranged: 8, magic: 12 };

/** A shot that hits `target` at `hitAt`. */
export function shotThatHits(style: Shot["style"], element: Element, shooter: Path, target: Path, hitAt: number): Shot {
  const to = onPath(target, hitAt);
  let at = hitAt;
  for (let i = 0; i < 6; i++) {
    const from = onPath(shooter, at);
    at = hitAt - (Math.hypot(to.x - from.x, to.y - from.y) - EDGE[style] - BALL_RADIUS) / SPEED[style];
  }
  const from = onPath(shooter, at);
  const far = Math.hypot(to.x - from.x, to.y - from.y);
  const [dx, dy] = [(to.x - from.x) / far, (to.y - from.y) / far];
  return { style, element, at, until: hitAt, hits: true, from: { x: from.x + dx * BALL_RADIUS, y: from.y + dy * BALL_RADIUS }, to: { x: to.x - dx * EDGE[style], y: to.y - dy * EDGE[style] } };
}

/** A shot from `shooter` at time `at` towards a place, that flies on for `reach`. */
export function shotAt(style: Shot["style"], element: Element, shooter: Path, place: Point, at: number, reach = 260): Shot {
  const from = onPath(shooter, at);
  const far = Math.hypot(place.x - from.x, place.y - from.y);
  const [dx, dy] = [(place.x - from.x) / far, (place.y - from.y) / far];
  return {
    style, element, at, until: at + reach / SPEED[style], hits: false,
    from: { x: from.x + dx * BALL_RADIUS, y: from.y + dy * BALL_RADIUS }, to: { x: from.x + dx * (BALL_RADIUS + reach), y: from.y + dy * (BALL_RADIUS + reach) },
  };
}

export function flying(shots: readonly Shot[], t: number) {
  return shots.filter((s) => t >= s.at && t < s.until).map((s) => {
    const v = (t - s.at) / (s.until - s.at);
    const far = Math.hypot(s.to.x - s.from.x, s.to.y - s.from.y);
    return { x: s.from.x + (s.to.x - s.from.x) * v, y: s.from.y + (s.to.y - s.from.y) * v, dx: (s.to.x - s.from.x) / far, dy: (s.to.y - s.from.y) / far, from: s.from, style: s.style, element: s.element };
  });
}

export function drawShots(ctx: Ctx, shots: readonly Shot[], t: number): void {
  const now = flying(shots, t);
  for (const p of now) {
    if (p.style !== "magic") continue;
    // A tail of light behind a ball of magic.
    for (let i = 1; i < 7; i++) glow(ctx, p.x - p.dx * i * 5, p.y - p.dy * i * 5, 14 - i * 1.6, ELEMENT_COLORS[p.element], 0.4 - i * 0.05);
  }
  drawProjectiles(ctx, now);
}

export interface Swing {
  at: number;
  element: Element;
  range: number;
}
/** A swing shows a bit longer than in the game, so that it can be seen in a video. */
const SWING_SECONDS = 0.32;

export interface Look {
  element: Element;
  style: CombatStyle;
  /** Before it has an element: grey. */
  plain?: boolean;
}

/** One player at time `t`. `hurtAt`: when it was hit. */
export function drawFighter(ctx: Ctx, place: Point, angle: number, look: Look, t: number, own: { shots: readonly Shot[]; swings: readonly Swing[]; hurtAt: readonly number[] }): void {
  const swing = own.swings.findLast((s) => t >= s.at && t < s.at + SWING_SECONDS);
  const shot = own.shots.findLast((s) => t >= s.at && t < s.at + 0.6);
  const every = look.style === "ranged" ? 0.25 : 0.55;
  const held = heldWeapon(look.style, look.element, { swinging: !!swing, shot: shot && Math.min(1, (t - shot.at) / every) });
  const hurt = Math.max(0, ...own.hurtAt.map((at) => fadeAfter(t, at, 0.22)));
  // Its shadow, and a small jolt when it is hit.
  ctx.save();
  ctx.fillStyle = "rgba(50, 30, 8, 0.3)";
  ctx.beginPath();
  ctx.ellipse(place.x + 2, place.y + 3, 11.5, 10, 0, 0, Math.PI * 2);
  ctx.fill();
  const jolt = Math.sin(t * 90) * 1.6 * hurt;
  drawFigure(ctx, place.x + jolt, place.y, angle, look.plain ? "#8a8a8a" : ELEMENT_COLORS[look.element], PLAYER_OUTLINE, hurt * 0.85, held);
  if (swing) {
    drawSwing(ctx, { x: place.x, y: place.y, radius: BALL_RADIUS, isNpc: false }, {
      progress: (t - swing.at) / SWING_SECONDS,
      swing: { id: "", element: swing.element, x: place.x, y: place.y, angle, range: swing.range, at: 0 },
    });
  }
  ctx.restore();
}

/** The health bar of the game; what was just lost is still white for a moment. */
export function drawHealth(ctx: Ctx, place: Point, now: number, before: number): void {
  const { x, y, width } = healthBarPlace({ ...place, radius: BALL_RADIUS });
  ctx.fillStyle = "#d32f2f";
  ctx.fillRect(x, y, width, HEALTHBAR_HEIGHT);
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(x, y, width * before, HEALTHBAR_HEIGHT);
  ctx.fillStyle = "#43a047";
  ctx.fillRect(x, y, width * now, HEALTHBAR_HEIGHT);
  ctx.strokeStyle = "#000";
  ctx.lineWidth = 1;
  ctx.strokeRect(x, y, width, HEALTHBAR_HEIGHT);
}

/** Pieces of an element that fly off who is hit, or who changes. */
export function splash(ctx: Ctx, at: Point, element: Element, t: number, when: number, reach: number, count = 16): void {
  const v = (t - when) / 0.45;
  if (v <= 0 || v >= 1) return;
  const out = 1 - (1 - v) ** 2;
  glow(ctx, at.x, at.y, reach * 1.1, ELEMENT_COLORS[element], 0.8 * (1 - v));
  ctx.save();
  for (let i = 0; i < count; i++) {
    const a = random(i + when) * Math.PI * 2;
    const far = reach * (0.3 + 0.7 * random(i + when + 40)) * out;
    ctx.beginPath();
    ctx.arc(at.x + Math.cos(a) * far, at.y + Math.sin(a) * far, (1 + random(i + 80) * 2.2) * (1 - v), 0, Math.PI * 2);
    ctx.fillStyle = i % 3 ? ELEMENT_COLORS[element] : "#ffffff";
    ctx.fill();
    ctx.lineWidth = 0.4;
    ctx.strokeStyle = "rgba(0, 0, 0, 0.5)";
    ctx.stroke();
  }
  ctx.restore();
}

/** Somebody takes on another element or style: a ring and a splash in its color. */
export function drawChange(ctx: Ctx, at: Point, element: Element, t: number, when: number): void {
  const v = (t - when) / 0.5;
  if (v <= 0 || v >= 1) return;
  splash(ctx, at, element, t, when, 34, 22);
  ctx.save();
  ctx.globalAlpha = 1 - v;
  ctx.beginPath();
  ctx.arc(at.x, at.y, 10 + 34 * (1 - (1 - v) ** 3), 0, Math.PI * 2);
  ctx.lineWidth = 5 * (1 - v) + 0.5;
  ctx.strokeStyle = "#ffffff";
  ctx.stroke();
  ctx.lineWidth = 3 * (1 - v) + 0.5;
  ctx.strokeStyle = ELEMENT_COLORS[element];
  ctx.stroke();
  ctx.restore();
}

/** The "-115" of the game, bigger, right of who is hit (or left, near the edge of the picture). */
export function drawLoss(ctx: Ctx, at: Point, amount: number, t: number, when: number, size = 15, side: 1 | -1 = 1): void {
  if (t < when || t > when + 0.75) return;
  ctx.save();
  ctx.globalAlpha = clamp01((when + 0.75 - t) / 0.25);
  bigText(ctx, `-${amount}`, at.x + side * 17, at.y - 6 - (t - when) * 10, size, "#ff3b30", 1.5 - 0.5 * pop(t, when, 16), side > 0 ? "left" : "right");
  ctx.restore();
}
