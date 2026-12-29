import { WOODCUTTING, woodRingRadius, type JobView } from "@prymoris/shared";
import { drawProgressDots } from "./common";

/** Whether the woodcutting ring is close enough to the trunk for a good chop (it turns green). */
export function ringInWindow(shrinkingMs: number, trunkRadius: number): boolean {
  const radius = woodRingRadius(shrinkingMs);
  return radius !== null && Math.abs(radius - trunkRadius) <= WOODCUTTING.window;
}

/** The shrinking ring around the tree (msSinceRing after it came; not there while it waits), the band where E is a good chop, and dots for the good chops. */
export function drawChopping(ctx: CanvasRenderingContext2D, view: Extract<JobView, { job: "woodcutting" }>, msSinceRing: number): void {
  const { x, y, radius } = view;
  // The band of good chops around the trunk's edge.
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, Math.PI * 2);
  ctx.strokeStyle = "rgba(255, 255, 255, 0.35)";
  ctx.lineWidth = WOODCUTTING.window * 2;
  ctx.stroke();
  // The ring.
  const shrinkingMs = msSinceRing - view.waitMs;
  const ring = woodRingRadius(shrinkingMs);
  if (ring !== null) {
    ctx.beginPath();
    ctx.arc(x, y, Math.max(0.5, ring), 0, Math.PI * 2);
    ctx.strokeStyle = ringInWindow(shrinkingMs, radius) ? "#7cff6b" : "#ffffff";
    ctx.lineWidth = 3;
    ctx.stroke();
  }
  // Good chops so far: filled dots above the tree.
  drawProgressDots(ctx, x, y - radius - 22, view.chops, WOODCUTTING.chops);
}
