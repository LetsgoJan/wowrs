import { ELEMENTS, ELEMENT_COLORS, levelProgress, type Element, type PerElement } from "@wowrs/shared";
import { xpBarText } from "./xpBar";

export const ELEMENT_BAR_RADIUS = 50;
const GAP = 12;
const MARGIN_BOTTOM = 16;
const BORDER = 3;
const ACTIVE_BORDER = 9;
const OUTLINE = 1.5;

// XP bar below each ball, with the level above it.
export const XP_BAR_WIDTH = ELEMENT_BAR_RADIUS * 2;
export const XP_BAR_HEIGHT = 16;
const LEVEL_TEXT_HEIGHT = 16;
const XP_GAP = 4;
const XP_COLORS = { fill: "#ab47bc", background: "#e0e0e0", text: "#000" };

export interface ElementSlot {
  element: Element;
  key: number;
  /** Center of the ball. */
  x: number;
  y: number;
  /** Vertical center of the level text above the XP bar. */
  levelY: number;
  /** Top of the XP bar. */
  xpBarY: number;
}

/**
 * Positions of the 7 element balls, centered at the bottom of the screen.
 * Room for the XP bar is always reserved, so the balls do not jump when it appears.
 */
export function elementBarLayout(screenWidth: number, screenHeight: number): ElementSlot[] {
  const step = ELEMENT_BAR_RADIUS * 2 + GAP;
  const totalWidth = ELEMENTS.length * step - GAP;
  const left = screenWidth / 2 - totalWidth / 2 + ELEMENT_BAR_RADIUS;
  const xpBarY = screenHeight - MARGIN_BOTTOM - XP_BAR_HEIGHT;
  const levelY = xpBarY - XP_GAP - LEVEL_TEXT_HEIGHT / 2;
  const y = levelY - LEVEL_TEXT_HEIGHT / 2 - XP_GAP - ACTIVE_BORDER / 2 - ELEMENT_BAR_RADIUS;
  return ELEMENTS.map((element, i) => ({ element, key: i + 1, x: left + i * step, y, levelY, xpBarY }));
}

/**
 * Draws the element bar. Expects a context in screen coordinates.
 * `xp` is the own player's XP per element; `xpBarAlpha` how visible each XP bar is.
 */
export function drawElementBar(
  ctx: CanvasRenderingContext2D,
  screenWidth: number,
  screenHeight: number,
  active: Element | null,
  xp: PerElement | null,
  xpBarAlpha: (element: Element) => number,
): void {
  ctx.save();
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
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
    ctx.font = "bold 40px system-ui, sans-serif";
    ctx.lineWidth = 4;
    ctx.strokeStyle = "#000";
    ctx.strokeText(String(slot.key), slot.x, slot.y);
    ctx.fillStyle = "#fff";
    ctx.fillText(String(slot.key), slot.x, slot.y);

    if (xp) drawXpBar(ctx, slot, xp[slot.element], xpBarAlpha(slot.element));
  }
  ctx.restore();
}

/** Level text with a purple XP bar below it, showing progress within the level. */
function drawXpBar(ctx: CanvasRenderingContext2D, slot: ElementSlot, xp: number, alpha: number): void {
  if (alpha <= 0) return;
  const progress = levelProgress(xp);
  const x = slot.x - XP_BAR_WIDTH / 2;
  ctx.save();
  ctx.globalAlpha = alpha;

  ctx.font = "bold 14px system-ui, sans-serif";
  ctx.fillStyle = "#000";
  ctx.fillText(`Level ${progress.level}`, slot.x, slot.levelY);

  ctx.fillStyle = XP_COLORS.background;
  ctx.fillRect(x, slot.xpBarY, XP_BAR_WIDTH, XP_BAR_HEIGHT);
  ctx.fillStyle = XP_COLORS.fill;
  ctx.fillRect(x, slot.xpBarY, XP_BAR_WIDTH * progress.fraction, XP_BAR_HEIGHT);
  ctx.strokeStyle = "#000";
  ctx.lineWidth = 1;
  ctx.strokeRect(x, slot.xpBarY, XP_BAR_WIDTH, XP_BAR_HEIGHT);

  ctx.font = "bold 12px system-ui, sans-serif";
  ctx.fillStyle = XP_COLORS.text;
  ctx.fillText(xpBarText(xp), slot.x, slot.xpBarY + XP_BAR_HEIGHT / 2);
  ctx.restore();
}
