import { ELEMENTS, ELEMENT_COLORS, type Element } from "@wowrs/shared";

export const ELEMENT_BAR_RADIUS = 50;
const GAP = 12;
const MARGIN_BOTTOM = 16;
const BORDER = 3;
const ACTIVE_BORDER = 9;
const OUTLINE = 1.5;

export interface ElementSlot {
  element: Element;
  key: number;
  x: number;
  y: number;
}

/** Positions of the 7 element balls, centered at the bottom of the screen. */
export function elementBarLayout(screenWidth: number, screenHeight: number): ElementSlot[] {
  const step = ELEMENT_BAR_RADIUS * 2 + GAP;
  const totalWidth = ELEMENTS.length * step - GAP;
  const left = screenWidth / 2 - totalWidth / 2 + ELEMENT_BAR_RADIUS;
  const y = screenHeight - MARGIN_BOTTOM - ACTIVE_BORDER / 2 - ELEMENT_BAR_RADIUS;
  return ELEMENTS.map((element, i) => ({ element, key: i + 1, x: left + i * step, y }));
}

/** Draws the element bar. Expects a context in screen coordinates. */
export function drawElementBar(
  ctx: CanvasRenderingContext2D,
  screenWidth: number,
  screenHeight: number,
  active: Element | null,
): void {
  ctx.save();
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.font = "bold 40px system-ui, sans-serif";
  for (const slot of elementBarLayout(screenWidth, screenHeight)) {
    ctx.beginPath();
    ctx.arc(slot.x, slot.y, ELEMENT_BAR_RADIUS, 0, Math.PI * 2);
    ctx.fillStyle = ELEMENT_COLORS[slot.element];
    ctx.fill();
    const border = slot.element === active ? ACTIVE_BORDER : BORDER;
    ctx.lineWidth = border;
    ctx.strokeStyle = "#fff";
    ctx.stroke();

    // Thin black outline around the white border.
    ctx.beginPath();
    ctx.arc(slot.x, slot.y, ELEMENT_BAR_RADIUS + border / 2 + OUTLINE / 2, 0, Math.PI * 2);
    ctx.lineWidth = OUTLINE;
    ctx.strokeStyle = "#000";
    ctx.stroke();

    // White digit with black outline: readable on every element color.
    ctx.lineWidth = 4;
    ctx.strokeStyle = "#000";
    ctx.strokeText(String(slot.key), slot.x, slot.y);
    ctx.fillStyle = "#fff";
    ctx.fillText(String(slot.key), slot.x, slot.y);
  }
  ctx.restore();
}
