import { BREWING, type BallState, type JobView } from "@prymoris/shared";
import { GAUGE, drawProgressDots } from "./common";

/** The color of the pressure gauge: green, then orange, then red when it is nearly full. */
export function pressureColor(pressure: number): string {
  return pressure < 0.5 ? "#51cf66" : pressure < 0.8 ? "#ffa94d" : "#ff6b6b";
}

/** The valves around the kettle (the whistling one blowing air), a pressure gauge above the ball and the releases. */
export function drawBrewing(ctx: CanvasRenderingContext2D, view: Extract<JobView, { job: "brewing" }>, me: BallState, timeMs: number): void {
  view.valves.forEach((v, i) => {
    const whistling = i === view.whistling;
    if (whistling) {
      // Puffs of air rise from it.
      for (let k = 0; k < 4; k++) {
        const t = ((timeMs / 700 + k / 4) % 1 + 1) % 1;
        const dx = (v.x - view.x) / 18;
        const dy = (v.y - view.y) / 18;
        ctx.beginPath();
        ctx.arc(v.x + dx * t * 20, v.y + dy * t * 20 - t * 10, 3 + t * 5, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(255, 255, 255, ${0.7 * (1 - t)})`;
        ctx.fill();
      }
    }
    ctx.beginPath();
    ctx.arc(v.x, v.y, whistling ? 5 : 4, 0, Math.PI * 2);
    ctx.fillStyle = whistling ? "#ffd43b" : "#b08d57";
    ctx.fill();
    ctx.strokeStyle = "#3b2a12";
    ctx.lineWidth = 1.5;
    ctx.stroke();
  });
  // The pressure gauge.
  const w = GAUGE.width;
  const left = me.x - w / 2;
  const top = me.y - me.radius - GAUGE.above;
  ctx.fillStyle = "rgba(20, 20, 20, 0.75)";
  ctx.fillRect(left - 2, top - 2, w + 4, GAUGE.height + 4);
  ctx.fillStyle = pressureColor(view.pressure);
  ctx.fillRect(left, top, w * view.pressure, GAUGE.height);
  const rim = Math.hypot(view.valves[0].x - view.x, view.valves[0].y - view.y);
  drawProgressDots(ctx, view.x, view.y - rim - 22, view.releases, BREWING.releases);
}
