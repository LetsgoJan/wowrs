import { ANCIENT_BRANCH, ELDERGROVE_ANCIENT, ELEMENT_COLORS, FIRE_PHASE, SHAKE_RANGES, type BallState } from "@wowrs/shared";
import { drawSymbolStone } from "./altars";
import { drawAncientTree } from "./ancientTree";

/**
 * The Eldergrove Ancient (see docs/DESIGN.md): the great tree, awake. In its middle glows the element it has now, around
 * it a ring shows how far the shaking ground reaches, and on fire its weak spot blinks red.
 */

/** How long the ground shows a shake (ms). */
export const SHAKE_SHOWN_MS = 450;
/** The weak spot goes on and off this often (ms). */
export const BLINK_MS = 250;

/** When each boss last shook the ground, from the count the server sends. */
export class ShakeTracker {
  private seen = new Map<string, { count: number; at: number }>();

  /** How far the shake of this boss is now, from 0 to 1; null: the ground is still. */
  progress(id: string, count: number, timeMs: number): number | null {
    const before = this.seen.get(id);
    if (!before || before.count !== count) this.seen.set(id, { count, at: before ? timeMs : -Infinity });
    const past = (timeMs - this.seen.get(id)!.at) / SHAKE_SHOWN_MS;
    return past < 1 ? past : null;
  }
}

/** Is the weak spot lit now? */
export function weakSpotLit(timeMs: number): boolean {
  return Math.floor(timeMs / BLINK_MS) % 2 === 0;
}

const shakes = new ShakeTracker();

export function drawAncientBoss(ctx: CanvasRenderingContext2D, boss: BallState, balls: readonly BallState[], timeMs: number): void {
  const { x, y, radius } = boss;
  const phase = boss.phase ?? 0;
  const range = boss.evading ? 0 : SHAKE_RANGES[phase];
  const onFire = phase === FIRE_PHASE;
  ctx.save();
  if (range > 0) {
    ring(ctx, x, y, range, 2, "rgba(90, 50, 20, 0.45)");
    const shake = shakes.progress(boss.id, boss.shakes ?? 0, timeMs);
    if (shake !== null) {
      ctx.beginPath();
      ctx.arc(x, y, range, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(120, 70, 30, ${0.4 * (1 - shake)})`;
      ctx.fill();
      for (const part of [1, 0.75]) ring(ctx, x, y, radius + (range - radius) * shake * part, 7 * (1 - shake) + 1, `rgba(80, 45, 15, ${1 - shake})`);
    }
  }
  for (const b of balls) if (b.name === ANCIENT_BRANCH) drawLimb(ctx, boss, b);
  drawAncientTree(ctx, x, y, radius, onFire);
  if (onFire) drawFlames(ctx, boss, timeMs);
  // Its element, in the middle.
  const color = ELEMENT_COLORS[boss.element];
  const glow = ctx.createRadialGradient(x, y, 8, x, y, 38);
  glow.addColorStop(0, color);
  glow.addColorStop(1, "rgba(255, 255, 255, 0)");
  disc(ctx, x, y, 38, glow);
  disc(ctx, x, y, 22, color);
  drawSymbolStone(ctx, boss.element, x, y, 14);
  ring(ctx, x, y, 22, 4, "#fff");
  ring(ctx, x, y, 25, 2, "#1b1b1b");
  if (boss.weakSpot !== undefined) {
    const spotX = x + Math.cos(boss.weakSpot) * radius * 0.9;
    const spotY = y + Math.sin(boss.weakSpot) * radius * 0.9;
    disc(ctx, spotX, spotY, 16, weakSpotLit(timeMs) ? "#ff1744" : "#6d0010");
    ring(ctx, spotX, spotY, 16, 3, weakSpotLit(timeMs) ? "#fff" : "#2b0006");
  }
  ctx.restore();
}

/** Is this ball drawn here instead of with the other NPCs? */
export function isAncientBoss(ball: Pick<BallState, "name">): boolean {
  return ball.name === ELDERGROVE_ANCIENT;
}

/** The arm from the trunk to the end of a branch: thinner towards the end. */
function drawLimb(ctx: CanvasRenderingContext2D, boss: BallState, end: BallState): void {
  const angle = Math.atan2(end.y - boss.y, end.x - boss.x);
  const sideX = -Math.sin(angle);
  const sideY = Math.cos(angle);
  ctx.beginPath();
  ctx.moveTo(boss.x + sideX * 13, boss.y + sideY * 13);
  ctx.lineTo(end.x + sideX * 4, end.y + sideY * 4);
  ctx.lineTo(end.x - sideX * 4, end.y - sideY * 4);
  ctx.lineTo(boss.x - sideX * 13, boss.y - sideY * 13);
  ctx.closePath();
  ctx.fillStyle = "#5a4026";
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = "#33230f";
  ctx.stroke();
}

function drawFlames(ctx: CanvasRenderingContext2D, boss: BallState, timeMs: number): void {
  for (let i = 0; i < 18; i++) {
    const angle = i * 2.4;
    const away = boss.radius * (0.5 + 0.5 * ((i * 0.37) % 1));
    const flicker = 0.75 + 0.25 * Math.sin(timeMs / 90 + i * 1.9);
    const x = boss.x + Math.cos(angle) * away;
    const y = boss.y + Math.sin(angle) * away;
    disc(ctx, x, y, 15 * flicker, "rgba(255, 87, 34, 0.75)");
    disc(ctx, x, y - 3, 8 * flicker, "rgba(255, 213, 79, 0.9)");
  }
}

function disc(ctx: CanvasRenderingContext2D, x: number, y: number, radius: number, fill: string | CanvasGradient): void {
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, Math.PI * 2);
  ctx.fillStyle = fill;
  ctx.fill();
}

function ring(ctx: CanvasRenderingContext2D, x: number, y: number, radius: number, width: number, color: string): void {
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, Math.PI * 2);
  ctx.lineWidth = width;
  ctx.strokeStyle = color;
  ctx.stroke();
}
