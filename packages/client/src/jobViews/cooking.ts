import type { JobView } from "@prymoris/shared";

const RAW_MEAT: [number, number, number] = [200, 66, 60];
const GOLDEN_MEAT: [number, number, number] = [176, 108, 40];

/** Color of the meat on the fire: red when raw, turning golden brown. */
export function meatColor(view: Extract<JobView, { job: "cooking" }>): string {
  const t = view.stage === "golden" ? 1 : Math.max(0, Math.min(1, view.progress));
  const [r, g, b] = RAW_MEAT.map((v, i) => Math.round(v + (GOLDEN_MEAT[i] - v) * t));
  return `rgb(${r}, ${g}, ${b})`;
}

/** The steak lies over the fire; when it is golden brown it glows, pulsing: press E now. */
export function drawCooking(ctx: CanvasRenderingContext2D, view: Extract<JobView, { job: "cooking" }>, timeMs: number): void {
  const { x, y } = view;
  if (view.stage === "golden") {
    const pulse = 0.5 + 0.5 * Math.sin(timeMs / 80);
    ctx.beginPath();
    ctx.arc(x, y, 14 + pulse * 4, 0, Math.PI * 2);
    ctx.fillStyle = `rgba(255, 215, 64, ${0.25 + pulse * 0.3})`;
    ctx.fill();
  }
  // A rim of fat, the meat and a round bone.
  ctx.strokeStyle = "#3b2a12";
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.ellipse(x, y, 10, 7, -0.3, 0, Math.PI * 2);
  ctx.fillStyle = "#ead2b8";
  ctx.fill();
  ctx.stroke();
  ctx.beginPath();
  ctx.ellipse(x - 0.5, y, 8, 5.5, -0.3, 0, Math.PI * 2);
  ctx.fillStyle = meatColor(view);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(x + 3, y - 1, 1.8, 0, Math.PI * 2);
  ctx.fillStyle = "#f5ede3";
  ctx.fill();
}
