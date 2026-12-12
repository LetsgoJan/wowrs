import type { JobView } from "@wowrs/shared";

const RAW_FISH: [number, number, number] = [158, 158, 158];
const GOLDEN_FISH: [number, number, number] = [212, 160, 23];

/** Color of the fish on the fire: grey when raw, turning golden brown. */
export function fishColor(view: Extract<JobView, { job: "cooking" }>): string {
  const t = view.stage === "golden" ? 1 : Math.max(0, Math.min(1, view.progress));
  const [r, g, b] = RAW_FISH.map((v, i) => Math.round(v + (GOLDEN_FISH[i] - v) * t));
  return `rgb(${r}, ${g}, ${b})`;
}

/** The fish lies over the fire; when it is golden brown it glows, pulsing: press E now. */
export function drawCooking(ctx: CanvasRenderingContext2D, view: Extract<JobView, { job: "cooking" }>, timeMs: number): void {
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
