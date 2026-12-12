import type { BallState, JobView, WorkState } from "@wowrs/shared";

/**
 * What the jobs look like in the world: what everybody sees (bubble spots, ...) and the minigame
 * of the own job (the line and bobber of fishing, ...). Drawn in world coordinates.
 */

const BUBBLE_COLOR = "rgba(255, 255, 255, 0.85)";
const BUBBLE_EDGE = "rgba(40, 90, 140, 0.8)";
const LINE_COLOR = "rgba(240, 240, 240, 0.9)";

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
export function drawOwnJob(ctx: CanvasRenderingContext2D, view: JobView, me: BallState, timeMs: number): void {
  ctx.save();
  if (view.job === "fishing") drawFishing(ctx, view, me, timeMs);
  else if (view.job === "cooking") drawCooking(ctx, view, timeMs);
  ctx.restore();
}

const RAW_FISH: [number, number, number] = [158, 158, 158];
const GOLDEN_FISH: [number, number, number] = [212, 160, 23];

/** Color of the fish on the fire: grey when raw, turning golden brown. */
export function fishColor(view: Extract<JobView, { job: "cooking" }>): string {
  const t = view.stage === "golden" ? 1 : Math.max(0, Math.min(1, view.progress));
  const [r, g, b] = RAW_FISH.map((v, i) => Math.round(v + (GOLDEN_FISH[i] - v) * t));
  return `rgb(${r}, ${g}, ${b})`;
}

/** The fish lies over the fire; when it is golden brown it glows, pulsing: press E now. */
function drawCooking(ctx: CanvasRenderingContext2D, view: Extract<JobView, { job: "cooking" }>, timeMs: number): void {
  const { x, y } = view;
  if (view.stage === "golden") {
    const pulse = 0.5 + 0.5 * Math.sin(timeMs / 80);
    ctx.beginPath();
    ctx.arc(x, y, 14 + pulse * 4, 0, Math.PI * 2);
    ctx.fillStyle = `rgba(255, 215, 64, ${0.25 + pulse * 0.3})`;
    ctx.fill();
  }
  const color = fishColor(view);
  // The body, the tail and an eye.
  ctx.beginPath();
  ctx.ellipse(x - 2, y, 9, 4.5, 0, 0, Math.PI * 2);
  ctx.fillStyle = color;
  ctx.fill();
  ctx.strokeStyle = "#3b2a12";
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(x + 6, y);
  ctx.lineTo(x + 12, y - 5);
  ctx.lineTo(x + 12, y + 5);
  ctx.closePath();
  ctx.fillStyle = color;
  ctx.fill();
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(x - 8, y - 1, 1.2, 0, Math.PI * 2);
  ctx.fillStyle = "#111";
  ctx.fill();
}

function drawFishing(ctx: CanvasRenderingContext2D, view: Extract<JobView, { job: "fishing" }>, me: BallState, timeMs: number): void {
  // The line from the ball to the bobber.
  ctx.beginPath();
  ctx.moveTo(me.x, me.y);
  ctx.lineTo(view.x, view.y);
  ctx.strokeStyle = LINE_COLOR;
  ctx.lineWidth = 1;
  ctx.stroke();
  if (view.dipping) {
    // The bobber is under: splash rings spread from it.
    for (let i = 0; i < 3; i++) {
      const r = 4 + ((timeMs / 6 + i * 6) % 18);
      ctx.beginPath();
      ctx.arc(view.x, view.y, r, 0, Math.PI * 2);
      ctx.strokeStyle = `rgba(255, 255, 255, ${1 - (r - 4) / 18})`;
      ctx.lineWidth = 2;
      ctx.stroke();
    }
    return;
  }
  // The bobber floats and bobs a little: red on top, white below.
  const bob = Math.sin(timeMs / 250) * 1;
  ctx.beginPath();
  ctx.arc(view.x, view.y + bob, 4, 0, Math.PI * 2);
  ctx.fillStyle = "#ffffff";
  ctx.fill();
  ctx.beginPath();
  ctx.arc(view.x, view.y + bob, 4, Math.PI, Math.PI * 2);
  ctx.fillStyle = "#e53935";
  ctx.fill();
  ctx.beginPath();
  ctx.arc(view.x, view.y + bob, 4, 0, Math.PI * 2);
  ctx.strokeStyle = "#333";
  ctx.lineWidth = 1;
  ctx.stroke();
}
