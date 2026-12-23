/** The tooltips above the own name that tell what E and T do here (see Action hint in docs/DESIGN.md). */

export interface ActionHint {
  text: string;
  /** Not possible yet: drawn greyed out. */
  locked?: boolean;
}

/** Room for the name label between the ball and what is above it (pixels). */
const NAME_GAP = 26;
const HINT_GAP = NAME_GAP + 5;
const HEIGHT = 22;
/** Between two hints above each other. */
const STACK_GAP = 3;
const PADDING = 8;
const FONT = "bold 13px system-ui, sans-serif";

/** How far above the edge of a ball speech bubbles and coin popups start: above its name, and above its hints. */
export function gapAboveBall(hints: number): number {
  return hints > 0 ? HINT_GAP + hints * HEIGHT + (hints - 1) * STACK_GAP + 4 : NAME_GAP;
}

/** Draws the hints above the name of a ball whose upper edge is at (x, top), the first one lowest, and returns how wide they are. Expects world coordinates. */
export function drawActionHints(ctx: CanvasRenderingContext2D, x: number, top: number, hints: readonly ActionHint[]): number {
  let widest = 0;
  ctx.save();
  ctx.font = FONT;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  hints.forEach(({ text, locked }, i) => {
    const width = ctx.measureText(text).width + PADDING * 2;
    widest = Math.max(widest, width);
    const boxTop = top - HINT_GAP - HEIGHT - i * (HEIGHT + STACK_GAP);
    ctx.beginPath();
    ctx.roundRect(x - width / 2, boxTop, width, HEIGHT, 6);
    ctx.fillStyle = locked ? "rgba(0, 0, 0, 0.45)" : "rgba(0, 0, 0, 0.7)";
    ctx.fill();
    ctx.fillStyle = locked ? "#a0a0a0" : "#ffffff";
    ctx.fillText(text, x, boxTop + HEIGHT / 2 + 1);
  });
  ctx.restore();
  return widest;
}
