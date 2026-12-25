import type { BallState, JobView } from "@prymoris/shared";

const LINE_COLOR = "rgba(240, 240, 240, 0.9)";

/** The line from the ball to the bobber; splash rings when the bobber dips. */
export function drawFishing(ctx: CanvasRenderingContext2D, view: Extract<JobView, { job: "fishing" }>, me: BallState, timeMs: number): void {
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
