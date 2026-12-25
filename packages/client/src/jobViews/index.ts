import { MINING, type BallState, type JobView, type WorkState } from "@prymoris/shared";
import { drawBrewing } from "./brewing";
import { drawProgressDots } from "./common";
import { drawCooking } from "./cooking";
import { drawFishing } from "./fishing";
import { drawIceSawing } from "./iceSawing";
import { drawSmelting } from "./smelting";
import { drawChopping } from "./woodcutting";

/**
 * What the jobs look like in the world: what everybody sees (bubble spots, ...) and the minigame
 * of the own job (the line and bobber of fishing, ...). Drawn in world coordinates.
 * Every job's minigame view has its own file in this folder.
 */

const BUBBLE_COLOR = "rgba(255, 255, 255, 0.85)";
const BUBBLE_EDGE = "rgba(40, 90, 140, 0.8)";

/** Positions of the little bubbles of a bubble spot at a time: they rise and pop in turn. */
export function bubbleCircles(x: number, y: number, id: number, timeMs: number): { x: number; y: number; r: number }[] {
  return Array.from({ length: 5 }, (_, i) => {
    const phase = ((timeMs / 900 + i / 5 + id * 0.37) % 1 + 1) % 1; // 0..1: grows, then pops
    const a = i * 2.4 + id;
    const d = 3 + (i % 3) * 3;
    return { x: x + Math.cos(a) * d, y: y + Math.sin(a) * d, r: 1 + phase * 2.5 };
  });
}

/** Draws what everybody sees of the jobs. */
export function drawWork(ctx: CanvasRenderingContext2D, work: WorkState, timeMs: number): void {
  ctx.save();
  ctx.lineWidth = 1;
  for (const b of work.bubbles) {
    for (const c of bubbleCircles(b.x, b.y, b.id, timeMs)) {
      ctx.beginPath();
      ctx.arc(c.x, c.y, c.r, 0, Math.PI * 2);
      ctx.fillStyle = BUBBLE_COLOR;
      ctx.fill();
      ctx.strokeStyle = BUBBLE_EDGE;
      ctx.stroke();
    }
  }
  ctx.restore();
}

/** Draws the minigame of the own job, around the own ball. */
export function drawOwnJob(ctx: CanvasRenderingContext2D, view: JobView, me: BallState, timeMs: number, startedAt = timeMs): void {
  ctx.save();
  if (view.job === "fishing") drawFishing(ctx, view, me, timeMs);
  else if (view.job === "cooking") drawCooking(ctx, view, timeMs);
  else if (view.job === "woodcutting") drawChopping(ctx, view, timeMs - startedAt);
  else if (view.job === "smelting") drawSmelting(ctx, view, me);
  else if (view.job === "iceSawing") drawIceSawing(ctx, view, me);
  else if (view.job === "brewing") drawBrewing(ctx, view, me, timeMs);
  else if (view.job === "mining") drawProgressDots(ctx, view.x, view.y - view.radius - 22, view.hits, MINING.hits);
  ctx.restore();
}
