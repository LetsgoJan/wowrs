import type { BallState } from "@prymoris/shared";

/**
 * What a fight does to a character, so everybody sees it (see NPC specials in docs/DESIGN.md): burning, poison, slows,
 * bloodlust and stolen life. Everything is drawn from simple shapes; freezing has its own ring (see render).
 */

type Ctx = CanvasRenderingContext2D;
type Place = Pick<BallState, "x" | "y" | "radius">;

/** One small shape of an effect: where it is, how big, and how visible (0 to 1). */
export interface Particle {
  x: number;
  y: number;
  size: number;
  alpha: number;
}

const FLAMES = 7;
const FLAME_MS = 700;
const BUBBLES_PER_STACK = 2;
const BUBBLE_MS = 1100;
const DROPS = 6;
const DROP_MS = 600;

const part = (value: number) => value - Math.floor(value);

/** The flames on a burning ball: they rise from it and get smaller, each at its own moment. */
export function flames(ball: Place, timeMs: number): Particle[] {
  return Array.from({ length: FLAMES }, (_, i) => {
    const t = part(timeMs / FLAME_MS + i * 0.37);
    const side = ((i + 0.5) / FLAMES) * 2 - 1;
    return {
      x: ball.x + side * ball.radius + Math.sin(timeMs / 110 + i * 2) * 1.5,
      y: ball.y + ball.radius * 0.5 - t * (ball.radius + 12),
      size: 5.5 * (1 - t * 0.7),
      alpha: 1 - t * 0.8,
    };
  });
}

/** The bubbles around a poisoned ball: more for every stack. */
export function poisonBubbles(ball: Place, stacks: number, timeMs: number): Particle[] {
  const count = Math.max(0, stacks) * BUBBLES_PER_STACK;
  return Array.from({ length: count }, (_, i) => {
    const t = part(timeMs / BUBBLE_MS + i * 0.31);
    const angle = i * 2.4; // spread around it, whatever the number
    return {
      x: ball.x + Math.cos(angle) * ball.radius,
      y: ball.y + Math.sin(angle) * ball.radius * 0.7 - t * 14,
      size: 1.5 + t * 2.5,
      alpha: 1 - t,
    };
  });
}

/** The drops of life on their way from a player to the NPC that stole it. */
export function lifeDrops(from: Place, to: Place, timeMs: number): Particle[] {
  return Array.from({ length: DROPS }, (_, i) => {
    const t = part(timeMs / DROP_MS + i / DROPS);
    return { x: from.x + (to.x - from.x) * t, y: from.y + (to.y - from.y) * t, size: 4 - t * 1.5, alpha: 0.9 };
  });
}

function dots(ctx: Ctx, particles: readonly Particle[], color: string, scale = 1): void {
  ctx.fillStyle = color;
  for (const p of particles) {
    ctx.globalAlpha = p.alpha;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.size * scale, 0, Math.PI * 2);
    ctx.fill();
  }
}

/** What lies under a character: the red glow of bloodlust, and the puddle of a slow. */
export function drawAuraUnder(ctx: Ctx, ball: BallState, timeMs: number): void {
  if (!ball.enraged && !ball.slowed) return;
  ctx.save();
  if (ball.enraged) {
    const pulse = 0.5 + 0.5 * Math.sin(timeMs / 120);
    for (const [gap, alpha] of [[16, 0.2], [10, 0.3], [5, 0.4]]) {
      ctx.beginPath();
      ctx.arc(ball.x, ball.y, ball.radius + gap + pulse * 4, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(230, 20, 20, ${alpha})`;
      ctx.fill();
    }
  }
  if (ball.slowed) {
    // A heavy puddle that drags along, with rings that close in.
    ctx.beginPath();
    ctx.ellipse(ball.x, ball.y + ball.radius * 0.4, ball.radius + 9, ball.radius + 5, 0, 0, Math.PI * 2);
    ctx.fillStyle = "rgba(90, 130, 190, 0.45)";
    ctx.fill();
    const t = part(timeMs / 900);
    ctx.beginPath();
    ctx.arc(ball.x, ball.y, ball.radius + 16 * (1 - t), 0, Math.PI * 2);
    ctx.lineWidth = 2.5;
    ctx.strokeStyle = `rgba(190, 220, 255, ${0.2 + t * 0.7})`;
    ctx.stroke();
  }
  ctx.restore();
}

/** What goes over a character: flames while it burns, green bubbles while it is poisoned. */
export function drawEffectsOver(ctx: Ctx, ball: BallState, timeMs: number): void {
  if (!ball.burning && !ball.poisoned) return;
  ctx.save();
  if (ball.burning) {
    const fire = flames(ball, timeMs);
    dots(ctx, fire, "#ff5a00");
    dots(ctx, fire, "#ffd54a", 0.5);
  }
  if (ball.poisoned) dots(ctx, poisonBubbles(ball, ball.poisoned, timeMs), "#7cff3a");
  ctx.restore();
}

/** Life that flows from a player to the NPC that stole it. */
export function drawLifeSteal(ctx: Ctx, from: Place, to: Place, timeMs: number): void {
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(from.x, from.y);
  ctx.lineTo(to.x, to.y);
  ctx.lineWidth = 3;
  ctx.strokeStyle = "rgba(200, 0, 40, 0.35)";
  ctx.stroke();
  dots(ctx, lifeDrops(from, to, timeMs), "#e0002f");
  ctx.restore();
}
