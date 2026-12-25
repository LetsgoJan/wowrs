import type { JobView } from "@prymoris/shared";

/** Pieces that several job views share. */

/** Where a gauge above the own ball is (the temperature of smelting, the pressure of brewing). */
export const GAUGE = { width: 70, height: 10, above: 34 } as const;

/** A row of dots centered on (x, y): the first `done` of `total` filled. */
export function drawProgressDots(ctx: CanvasRenderingContext2D, x: number, y: number, done: number, total: number): void {
  for (let i = 0; i < total; i++) {
    const dx = (i - (total - 1) / 2) * 12;
    ctx.beginPath();
    ctx.arc(x + dx, y, 4, 0, Math.PI * 2);
    ctx.fillStyle = i < done ? "#ffd54f" : "rgba(0, 0, 0, 0.35)";
    ctx.fill();
    ctx.strokeStyle = "#3b2a12";
    ctx.lineWidth = 1;
    ctx.stroke();
  }
}

/** Does the clock of the own minigame start again: another job or work spot, or a press of E in woodcutting? */
export function restartsClock(prev: JobView | null, now: JobView): boolean {
  if (prev === null || prev.job !== now.job || prev.x !== now.x || prev.y !== now.y) return true;
  return now.job === "woodcutting" && prev.job === "woodcutting" && now.swings !== prev.swings;
}
