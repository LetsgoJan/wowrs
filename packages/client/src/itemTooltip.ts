import { ITEMS, carryEffect, useHint, type Inventory } from "@wowrs/shared";
import { slotAt } from "./inventoryScreen";
import { articleAt, insideShop } from "./shopScreen";
import { wrapText } from "./speechBubbles";

/** The tooltip at the mouse when it hovers over a shop article or an item in the inventory. */

const MAX_TEXT_WIDTH = 220;
const PADDING = 8;
const LINE_HEIGHT = 17;
const FONT = "13px system-ui, sans-serif";
/** Distance between the mouse and the tooltip, and the least distance to the edge of the screen. */
const MOUSE_GAP = 14;
const MARGIN = 4;

interface Point {
  x: number;
  y: number;
}

/** What the tooltip at the mouse says, or null. The shop lies over the inventory (null: not open). */
export function tooltipAt(width: number, height: number, mouse: Point, shopOpen: boolean, inventory: Inventory | null): string | null {
  if (shopOpen && insideShop(width, height, mouse.x, mouse.y)) return articleAt(width, height, mouse.x, mouse.y)?.description ?? null;
  const slot = inventory ? slotAt(width, height, mouse.x, mouse.y) : null;
  const item = slot === null ? null : inventory?.[slot];
  if (!item) return null;
  const hint = useHint(item) ?? carryEffect(item);
  return hint ? `${ITEMS[item].name}: ${hint.charAt(0).toLowerCase()}${hint.slice(1)}` : ITEMS[item].name;
}

/** The top left corner of a tooltip: right below the mouse, or on its other side where it would leave the screen. */
export function tooltipPosition(width: number, height: number, mouse: Point, box: { width: number; height: number }): Point {
  const place = (at: number, size: number, screen: number) =>
    Math.max(MARGIN, at + MOUSE_GAP + size + MARGIN <= screen ? at + MOUSE_GAP : at - MOUSE_GAP - size);
  return { x: place(mouse.x, box.width, width), y: place(mouse.y, box.height, height) };
}

/** Draws the tooltip. Expects a context in screen coordinates. */
export function drawTooltip(ctx: CanvasRenderingContext2D, width: number, height: number, mouse: Point, text: string): void {
  ctx.save();
  ctx.font = FONT;
  const lines = wrapText(text, MAX_TEXT_WIDTH, (s) => ctx.measureText(s).width);
  const box = {
    width: Math.max(...lines.map((l) => ctx.measureText(l).width)) + PADDING * 2,
    height: lines.length * LINE_HEIGHT + PADDING * 2,
  };
  const { x, y } = tooltipPosition(width, height, mouse, box);
  ctx.beginPath();
  ctx.roundRect(x, y, box.width, box.height, 6);
  ctx.fillStyle = "rgba(0, 0, 0, 0.9)";
  ctx.fill();
  ctx.lineWidth = 1;
  ctx.strokeStyle = "rgba(255, 255, 255, 0.35)";
  ctx.stroke();
  ctx.fillStyle = "#fff";
  ctx.textAlign = "left";
  ctx.textBaseline = "middle";
  lines.forEach((l, i) => ctx.fillText(l, x + PADDING, y + PADDING + (i + 0.5) * LINE_HEIGHT));
  ctx.restore();
}
