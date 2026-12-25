import { insideRect, type Rect } from "./rect";
import { touchMode } from "./touchMode";

/** Behind the inventory, the shop, the bank and the store: darker on a touch screen, where they lie over the spells. */
export const panelBackground = () => (touchMode.on ? "rgba(16, 16, 16, 0.88)" : "rgba(0, 0, 0, 0.6)");

/** The cross that closes the shop, the bank or the store on a touch screen: in the top right corner of its panel. With a keyboard E does that. */

const SIZE = 36;

export function crossRect(panel: Rect): Rect {
  return { x: panel.x + panel.width - SIZE, y: panel.y, width: SIZE, height: SIZE };
}

/** Is the point on the cross? Never without a touch screen. */
export function onCross(panel: Rect, x: number, y: number): boolean {
  return touchMode.on && insideRect(crossRect(panel), x, y);
}

/** Draws the cross, on a touch screen. */
export function drawCross(ctx: CanvasRenderingContext2D, panel: Rect): void {
  if (!touchMode.on) return;
  const r = crossRect(panel);
  const [x, y, arm] = [r.x + r.width / 2, r.y + r.height / 2, 7];
  ctx.beginPath();
  ctx.moveTo(x - arm, y - arm);
  ctx.lineTo(x + arm, y + arm);
  ctx.moveTo(x + arm, y - arm);
  ctx.lineTo(x - arm, y + arm);
  ctx.lineWidth = 3;
  ctx.lineCap = "round";
  ctx.strokeStyle = "#f5c542";
  ctx.stroke();
}
