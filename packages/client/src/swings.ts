import { ELEMENT_COLORS, MELEE_ANGLE, type BallState, type MeleeSwing } from "@prymoris/shared";
import { drawGlow } from "./weapons";

/** How long a swing is drawn (ms). */
export const SWING_SHOWN_MS = 220;

/** A swing to draw: how far it is, from 0 to 1. */
export interface VisibleSwing {
  swing: MeleeSwing;
  progress: number;
}

/**
 * The swings of melee as the client knows them (see Combat styles in docs/DESIGN.md). Swings of others are shown at the
 * same time as the balls, a bit in the past; an own swing right when it arrives. Rendering only.
 */
export class SwingView {
  /** The last swing of every ball, and when it arrived (ms of this client). */
  private swings = new Map<string, { swing: MeleeSwing; arrived: number }>();

  receive(now: number, swings: readonly MeleeSwing[] = []): void {
    for (const swing of swings) this.swings.set(swing.id, { swing, arrived: now });
  }

  /** The swings to draw at `now`, when other balls are shown as they were at server time `shownTime`; by ball id. */
  visible(now: number, shownTime: number, myId: string | null): Map<string, VisibleSwing> {
    const out = new Map<string, VisibleSwing>();
    for (const [id, { swing, arrived }] of this.swings) {
      const progress = (id === myId ? now - arrived : shownTime - swing.at) / SWING_SHOWN_MS;
      if (progress >= 1) this.swings.delete(id);
      else if (progress >= 0) out.set(id, { swing, progress });
    }
    return out;
  }

  clear(): void {
    this.swings.clear();
  }
}

/**
 * Draws a swing around the ball that makes it (where that is now): the fan that it hits lights up in the color of its
 * element behind a blade that sweeps through it. Players swing the sword they hold (see weapons.ts), NPCs only leave the sweep. Expects world coordinates.
 */
export function drawSwing(ctx: CanvasRenderingContext2D, ball: Pick<BallState, "x" | "y" | "radius" | "isNpc">, { swing, progress }: VisibleSwing): void {
  const width = swing.round ? Math.PI * 2 : MELEE_ANGLE;
  const from = swing.angle - width / 2;
  // The blade goes quickly to the other side; then the fan fades.
  const blade = from + width * Math.min(1, progress / 0.6);
  const fade = progress < 0.6 ? 1 : (1 - progress) / 0.4;
  const color = ELEMENT_COLORS[swing.element];
  ctx.save();
  ctx.translate(ball.x, ball.y);
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.arc(0, 0, swing.range, from, blade);
  ctx.closePath();
  ctx.globalAlpha = 0.45 * fade;
  ctx.fillStyle = color;
  ctx.fill();
  ctx.globalAlpha = fade;
  ctx.beginPath();
  ctx.arc(0, 0, swing.range - 1.5, from, blade);
  ctx.lineWidth = 3;
  ctx.strokeStyle = "#fff";
  ctx.stroke();
  if (!ball.isNpc) drawSword(ctx, blade, ball.radius, swing.range, color);
  ctx.restore();
}

/** A sword from the edge of the ball to the end of the swing: a blade in a glow of `color`, a guard and a grip. */
function drawSword(ctx: CanvasRenderingContext2D, angle: number, near: number, far: number, color: string): void {
  ctx.rotate(angle);
  drawGlow(ctx, near + 6, far - 3, 0, color);
  ctx.lineCap = "round";
  const line = (x1: number, y1: number, x2: number, y2: number, width: number, color: string) => {
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.lineWidth = width;
    ctx.strokeStyle = color;
    ctx.stroke();
  };
  line(near + 4, 0, far - 2, 0, 5, "#37474f");
  line(near + 4, 0, far - 2, 0, 3, "#eceff1");
  line(near - 2, 0, near + 3, 0, 3.5, "#6d4c41");
  line(near + 4, -4.5, near + 4, 4.5, 3, "#c9a227");
}
