import { SMELTING, type BallState, type JobView } from "@prymoris/shared";
import { GAUGE } from "./common";

/** The x of a temperature (0 to 100) on the gauge, from its left edge. */
export function gaugeX(left: number, temperature: number): number {
  return left + (Math.max(0, Math.min(100, temperature)) / 100) * GAUGE.width;
}

/** A temperature gauge above the ball: the green zone, the slag zone, the temperature, and below it how far the bar is. */
export function drawSmelting(ctx: CanvasRenderingContext2D, view: Extract<JobView, { job: "smelting" }>, me: BallState): void {
  const left = me.x - GAUGE.width / 2;
  const top = me.y - me.radius - GAUGE.above;
  ctx.fillStyle = "rgba(20, 20, 20, 0.75)";
  ctx.fillRect(left - 2, top - 2, GAUGE.width + 4, GAUGE.height + 9);
  // Cold to hot.
  const g = ctx.createLinearGradient(left, 0, left + GAUGE.width, 0);
  g.addColorStop(0, "#3b5bdb");
  g.addColorStop(0.6, "#e8a33c");
  g.addColorStop(1, "#e03131");
  ctx.fillStyle = g;
  ctx.globalAlpha = 0.55;
  ctx.fillRect(left, top, GAUGE.width, GAUGE.height);
  ctx.globalAlpha = 1;
  const green0 = gaugeX(left, SMELTING.greenMin);
  ctx.fillStyle = "rgba(81, 207, 102, 0.85)";
  ctx.fillRect(green0, top, gaugeX(left, SMELTING.greenMax) - green0, GAUGE.height);
  const slag = gaugeX(left, SMELTING.slag);
  ctx.fillStyle = "#7a0d0d";
  ctx.fillRect(slag, top, left + GAUGE.width - slag, GAUGE.height);
  // The temperature: a white needle.
  const t = gaugeX(left, view.temperature);
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(t - 1.5, top - 3, 3, GAUGE.height + 6);
  // How far the bar is.
  ctx.fillStyle = "rgba(255, 255, 255, 0.2)";
  ctx.fillRect(left, top + GAUGE.height + 3, GAUGE.width, 3);
  ctx.fillStyle = "#ffd54f";
  ctx.fillRect(left, top + GAUGE.height + 3, GAUGE.width * view.progress, 3);
}
