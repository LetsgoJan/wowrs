import type { Ctx, Point } from "../shorts/draw";

/** Light and dark over the scenes of the short. */

export function flash(ctx: Ctx, w: number, h: number, alpha: number, color = "235, 250, 255"): void {
  if (alpha <= 0) return;
  ctx.fillStyle = `rgba(${color}, ${alpha})`;
  ctx.fillRect(0, 0, w, h);
}

/** A ring that runs out over the floor: the time stops, or goes on. */
export function wave(ctx: Ctx, at: Point, t: number, from: number, seconds: number, reach: number, color: string, inward = false): void {
  const v = (t - from) / seconds;
  if (v <= 0 || v >= 1) return;
  const r = reach * (inward ? 1 - v : 1 - (1 - v) ** 2);
  ctx.save();
  ctx.globalAlpha = 0.9 * (inward ? v : 1 - v);
  ctx.strokeStyle = color;
  for (const [out, width] of [[0, 9], [-16, 4], [-30, 2]]) {
    ctx.lineWidth = width;
    ctx.beginPath();
    ctx.arc(at.x, at.y, Math.max(0, r + out), 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.restore();
}

/** Darker towards the edges of the picture. */
export function edges(ctx: Ctx, w: number, h: number, color = "2, 10, 20", strength = 0.75): void {
  const g = ctx.createRadialGradient(w / 2, h * 0.47, h * 0.26, w / 2, h * 0.47, h * 0.62);
  g.addColorStop(0, `rgba(${color}, 0)`);
  g.addColorStop(1, `rgba(${color}, ${strength})`);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);
}
