import type { EquipmentSlot } from "@prymoris/shared";
import type { BagView } from "./inventoryScreen";

/**
 * The pictures on the buttons of the inventory screen and in its empty equipment slots, made of simple
 * shapes. Each is drawn around (0, 0) in units of half the picture's size: -1 to 1 is the whole picture.
 */

type Ctx = CanvasRenderingContext2D;
const OUTLINE = "#1e1a16";
const FAINT = "rgba(255, 255, 255, 0.16)";
const FAINT_OUTLINE = "rgba(255, 255, 255, 0.3)";

function shape(ctx: Ctx, path: () => void, fill: string): void {
  ctx.beginPath();
  path();
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.stroke();
}

function poly(ctx: Ctx, points: readonly number[], fill: string): void {
  shape(
    ctx,
    () => {
      for (let i = 0; i < points.length; i += 2) ctx.lineTo(points[i], points[i + 1]);
      ctx.closePath();
    },
    fill,
  );
}

const circle = (ctx: Ctx, x: number, y: number, r: number, fill: string) => shape(ctx, () => ctx.arc(x, y, r, 0, Math.PI * 2), fill);
const box = (ctx: Ctx, x: number, y: number, width: number, height: number, fill: string) => shape(ctx, () => ctx.rect(x, y, width, height), fill);

const SHIELD = [-0.7, -0.75, 0, -0.95, 0.7, -0.75, 0.65, 0.15, 0, 0.95, -0.65, 0.15];

/** The bag of the inventory, as an SVG path from -12 to 12: a full sack, tied at the neck. As an outline it is on the button of a touch screen. */
export const BAG_OUTLINE = "M-3.5 -5L-6 -10.5Q-3 -8.8 0 -10.5Q3 -8.8 6 -10.5L3.5 -5M-5 -5H5M-3.5 -5C-8 -1.5 -10 2 -9.5 6C-9 9.8 -5 10.5 0 10.5S9 9.8 9.5 6C10 2 8 -1.5 3.5 -5";

const VIEW_ICONS: Record<BagView, (ctx: Ctx) => void> = {
  // The bag in brown leather, with a cord around its neck.
  inventory: (ctx) => {
    ctx.scale(1 / 12, 1 / 12);
    ctx.lineWidth = 1;
    const bag = new Path2D(BAG_OUTLINE);
    ctx.fillStyle = "#a9743f";
    ctx.fill(bag);
    ctx.stroke(bag);
    box(ctx, -5, -6.2, 10, 2.4, "#5d3a1a");
  },
  // A shield with a sword in front of it.
  equipment: (ctx) => {
    poly(ctx, SHIELD, "#4f7cac");
    poly(ctx, [-0.1, -0.8, 0, -0.98, 0.1, -0.8, 0.1, 0.3, -0.1, 0.3], "#e3e8ec");
    box(ctx, -0.36, 0.28, 0.72, 0.15, "#f5c542");
    box(ctx, -0.08, 0.43, 0.16, 0.34, "#5d3a1a");
  },
  // Three bars, each higher than the last.
  skills: (ctx) => {
    box(ctx, -0.85, 0.25, 0.48, 0.6, "#66bb6a");
    box(ctx, -0.24, -0.25, 0.48, 1.1, "#42a5f5");
    box(ctx, 0.37, -0.75, 0.48, 1.6, "#ab47bc");
  },
};

const SLOT_ICONS: Record<EquipmentSlot, (ctx: Ctx) => void> = {
  head: (ctx) => {
    shape(ctx, () => ctx.arc(0, 0, 0.75, Math.PI, 0), FAINT);
    poly(ctx, [-0.75, 0, 0.75, 0, 0.75, 0.6, 0.3, 0.6, 0.3, 0.2, -0.3, 0.2, -0.3, 0.6, -0.75, 0.6], FAINT);
  },
  amulet: (ctx) => {
    poly(ctx, [-0.6, -0.85, -0.42, -0.85, 0, -0.15, 0.42, -0.85, 0.6, -0.85, 0.1, 0, -0.1, 0], FAINT);
    circle(ctx, 0, 0.38, 0.4, FAINT);
  },
  weapon: (ctx) => {
    poly(ctx, [-0.13, -0.75, 0, -0.95, 0.13, -0.75, 0.13, 0.35, -0.13, 0.35], FAINT);
    box(ctx, -0.45, 0.35, 0.9, 0.16, FAINT);
    box(ctx, -0.1, 0.51, 0.2, 0.42, FAINT);
  },
  chest: (ctx) =>
    poly(ctx, [-0.4, -0.75, -0.2, -0.55, 0.2, -0.55, 0.4, -0.75, 0.9, -0.45, 0.75, 0, 0.5, -0.1, 0.5, 0.8, -0.5, 0.8, -0.5, -0.1, -0.75, 0, -0.9, -0.45], FAINT),
  shield: (ctx) => poly(ctx, SHIELD, FAINT),
  legs: (ctx) => poly(ctx, [-0.55, -0.85, 0.55, -0.85, 0.65, 0.85, 0.15, 0.85, 0, -0.25, -0.15, 0.85, -0.65, 0.85], FAINT),
  hands: (ctx) => poly(ctx, [-0.4, 0.85, -0.4, 0.3, -0.75, -0.1, -0.55, -0.3, -0.3, -0.1, -0.3, -0.85, 0.5, -0.85, 0.5, 0.3, 0.4, 0.85], FAINT),
  feet: (ctx) => poly(ctx, [-0.5, -0.8, 0.1, -0.8, 0.1, 0.1, 0.75, 0.35, 0.8, 0.75, -0.5, 0.75], FAINT),
  ring: (ctx) => {
    circle(ctx, 0, 0.2, 0.62, FAINT);
    circle(ctx, 0, 0.2, 0.4, "rgba(0, 0, 0, 0.5)");
    poly(ctx, [0, -0.35, -0.28, -0.65, 0, -0.92, 0.28, -0.65], FAINT);
  },
};

function drawAt(ctx: Ctx, x: number, y: number, size: number, outline: string, draw: (ctx: Ctx) => void): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(size / 2, size / 2);
  ctx.lineJoin = "round";
  ctx.lineWidth = 0.08;
  ctx.strokeStyle = outline;
  draw(ctx);
  ctx.restore();
}

/** Draws the picture of a view of the inventory screen centered on (x, y), `size` pixels big. */
export function drawViewIcon(ctx: Ctx, view: BagView, x: number, y: number, size: number): void {
  drawAt(ctx, x, y, size, OUTLINE, VIEW_ICONS[view]);
}

/** Draws what belongs in an empty equipment slot, faintly. */
export function drawSlotIcon(ctx: Ctx, slot: EquipmentSlot, x: number, y: number, size: number): void {
  drawAt(ctx, x, y, size, FAINT_OUTLINE, SLOT_ICONS[slot]);
}
