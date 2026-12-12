/** The tooltip above the own name that tells what E does here (see Action hint in docs/DESIGN.md). */

/** Room for the name label between the ball and what is above it (pixels). */
const NAME_GAP = 26;
const HINT_GAP = NAME_GAP + 5;
const HEIGHT = 22;
const PADDING = 8;
const FONT = "bold 13px system-ui, sans-serif";

/** How far above the edge of a ball speech bubbles and coin popups start: above its name, and above the hint if it has one. */
export function gapAboveBall(hasHint: boolean): number {
  return hasHint ? HINT_GAP + HEIGHT + 4 : NAME_GAP;
}

/** Draws the hint above the name of a ball whose upper edge is at (x, top). Expects world coordinates. */
export function drawActionHint(ctx: CanvasRenderingContext2D, x: number, top: number, text: string): void {
  ctx.save();
  ctx.font = FONT;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  const width = ctx.measureText(text).width + PADDING * 2;
  const boxTop = top - HINT_GAP - HEIGHT;
  ctx.beginPath();
  ctx.roundRect(x - width / 2, boxTop, width, HEIGHT, 6);
  ctx.fillStyle = "rgba(0, 0, 0, 0.7)";
  ctx.fill();
  ctx.fillStyle = "#ffffff";
  ctx.fillText(text, x, boxTop + HEIGHT / 2 + 1);
  ctx.restore();
}
