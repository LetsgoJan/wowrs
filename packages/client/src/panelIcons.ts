import type { EquipmentSlot } from "@wowrs/shared";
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

function star(ctx: Ctx, x: number, y: number, r: number, fill: string): void {
  const points = Array.from({ length: 10 }, (_, i) => {
    const angle = -Math.PI / 2 + (i * Math.PI) / 5;
    const reach = i % 2 === 0 ? r : r * 0.45;
    return [x + Math.cos(angle) * reach, y + Math.sin(angle) * reach];
  });
  poly(ctx, points.flat(), fill);
}

const SHIELD = [-0.7, -0.75, 0, -0.95, 0.7, -0.75, 0.65, 0.15, 0, 0.95, -0.65, 0.15];

const VIEW_ICONS: Record<BagView, (ctx: Ctx) => void> = {
  // A loot bag: a full sack, tied at the neck, with a coin on it.
  inventory: (ctx) => {
    poly(ctx, [-0.4, -0.9, 0, -0.72, 0.4, -0.9, 0.22, -0.42, -0.22, -0.42], "#a9743f");
    shape(ctx, () => ctx.ellipse(0, 0.28, 0.78, 0.64, 0, 0, Math.PI * 2), "#a9743f");
    box(ctx, -0.3, -0.5, 0.6, 0.18, "#5d3a1a");
    circle(ctx, 0, 0.3, 0.26, "#f5c542");
  },
  // A shield with a sword in front of it.
  equipment: (ctx) => {
    poly(ctx, SHIELD, "#4f7cac");
    poly(ctx, [-0.1, -0.8, 0, -0.98, 0.1, -0.8, 0.1, 0.3, -0.1, 0.3], "#e3e8ec");
    box(ctx, -0.36, 0.28, 0.72, 0.15, "#f5c542");
    box(ctx, -0.08, 0.43, 0.16, 0.34, "#5d3a1a");
  },
  // Three bars, each higher than the last, with a star above them.
  skills: (ctx) => {
    box(ctx, -0.85, 0.35, 0.48, 0.5, "#66bb6a");
    box(ctx, -0.24, 0, 0.48, 0.85, "#42a5f5");
    box(ctx, 0.37, -0.35, 0.48, 1.2, "#ab47bc");
    star(ctx, -0.38, -0.5, 0.45, "#f5c542");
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
