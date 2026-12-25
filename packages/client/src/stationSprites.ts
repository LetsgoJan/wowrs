import type { Station, StationType } from "@prymoris/shared";
import { canvasShapes, type Shapes } from "./npcSprites";

/**
 * The supply and deposit objects of the jobs (see Jobs in docs/DESIGN.md), seen from above with
 * simple shapes. A drawing is made in units of the object's radius: (1, 0) is the right edge of
 * its circle.
 */

const OUTLINE = "#2b2118";
const SHADOW = "rgba(0, 0, 0, 0.3)";

/** Logs seen from the side: a brown bar with a light round end on the right. */
function log(s: Shapes, y: number, x0: number, x1: number): void {
  s.poly([x0, y - 0.22, x1, y - 0.22, x1, y + 0.22, x0, y + 0.22], "#8d5a2b");
  s.circle(x1, y, 0.22, "#d7a86e");
}

/** A lump of ore. */
function lump(s: Shapes, x: number, y: number, r: number, color: string): void {
  s.poly([x - r, y, x - r * 0.4, y - r, x + r * 0.7, y - r * 0.6, x + r, y + r * 0.3, x + r * 0.2, y + r], color);
}

/** A barrel seen from above: a round wooden top with a metal ring. */
function barrelTop(s: Shapes, x: number, y: number, r: number): void {
  s.circle(x, y, r, "#6d6d6d");
  s.circle(x, y, r * 0.82, "#a0703f");
  s.line([x - r * 0.5, y, x + r * 0.5, y], 0.04, "#6b4a26");
}

/** A wooden cart or sled bed, w x h half sizes. */
function bed(s: Shapes, w: number, h: number, color: string): void {
  s.poly([-w, -h, w, -h, w, h, -w, h], color);
}

export const STATION_DRAWINGS: Record<StationType, (s: Shapes) => void> = {
  fishBasket: (s) => {
    // A round wicker basket with three fish in it.
    s.circle(0, 0, 1, "#c8a165");
    s.circle(0, 0, 0.78, "#8f6a3a");
    for (const a of [0, 2.1, 4.2]) s.ellipse(Math.cos(a) * 0.35, Math.sin(a) * 0.35, 0.38, 0.16, "#a9c8de", a + 1.2);
  },
  woodpile: (s) => {
    // Stacked logs with their round ends.
    log(s, -0.55, -0.95, 0.7);
    log(s, 0, -0.95, 0.75);
    log(s, 0.55, -0.95, 0.7);
  },
  oreCart: (s) => {
    // A grey mine cart full of copper ore, with its wheels on the sides.
    for (const y of [-0.85, 0.85]) for (const x of [-0.55, 0.55]) s.circle(x, y, 0.18, "#333");
    bed(s, 0.95, 0.75, "#757575");
    bed(s, 0.75, 0.55, "#4e4e4e");
    lump(s, -0.3, -0.15, 0.3, "#c97a3a");
    lump(s, 0.3, 0.1, 0.3, "#d9822b");
    lump(s, -0.1, 0.3, 0.25, "#b5692d");
  },
  oreCrate: (s) => {
    // An open wooden crate with dark iron ore.
    bed(s, 0.85, 0.85, "#9c7a54");
    bed(s, 0.65, 0.65, "#5d4630");
    lump(s, -0.25, -0.2, 0.32, "#4a4a4f");
    lump(s, 0.25, 0.15, 0.3, "#5a5a60");
    lump(s, -0.15, 0.35, 0.22, "#3e3e42");
  },
  barRack: (s) => {
    // A wooden rack with iron bars on it.
    bed(s, 0.95, 0.75, "#6b4a26");
    for (const y of [-0.42, 0, 0.42]) s.poly([-0.75, y - 0.14, 0.75, y - 0.14, 0.75, y + 0.14, -0.75, y + 0.14], "#9ea7ad");
  },
  meatBarrel: (s) => {
    // A barrel with raw meat on top.
    barrelTop(s, 0, 0, 1);
    s.ellipse(-0.2, -0.15, 0.4, 0.28, "#c8423e", 0.4);
    s.ellipse(0.25, 0.25, 0.35, 0.25, "#b5352f", -0.3);
  },
  servingTable: (s) => {
    // A round table with plates, one with cooked meat.
    s.circle(0, 0, 1, "#d2b48c");
    s.circle(-0.4, -0.3, 0.3, "#f5f5f5");
    s.circle(0.4, -0.3, 0.3, "#f5f5f5");
    s.circle(0, 0.4, 0.3, "#f5f5f5");
    s.ellipse(0, 0.4, 0.18, 0.13, "#8a4b22");
  },
  iceSled: (s) => {
    // Two runners under a wooden bed with light blue ice blocks.
    for (const y of [-0.8, 0.8]) s.line([-0.95, y, 0.8, y, 0.95, y * 0.7], 0.1, "#5d4630");
    bed(s, 0.8, 0.65, "#8d6e63");
    for (const [x, y] of [[-0.4, -0.3], [0.3, -0.3], [-0.05, 0.3]]) s.poly([x - 0.28, y - 0.25, x + 0.28, y - 0.25, x + 0.28, y + 0.25, x - 0.28, y + 0.25], "#b9e6f7");
  },
  maltSacks: (s) => {
    // Three tied sacks of grain.
    for (const [x, y] of [[-0.45, -0.4], [0.45, -0.35], [0, 0.45]]) {
      s.circle(x, y, 0.45, "#e6c98a");
      s.circle(x, y, 0.12, "#7a5a2a");
    }
  },
  aleCart: (s) => {
    // A cart with three barrels of ale, its wheels on the sides.
    for (const y of [-0.85, 0.85]) s.circle(0, y, 0.2, "#333");
    bed(s, 0.95, 0.75, "#7a4b2a");
    barrelTop(s, -0.48, -0.3, 0.33);
    barrelTop(s, 0.48, -0.3, 0.33);
    barrelTop(s, 0, 0.35, 0.33);
  },
};

/** Draws a supply or deposit object, as big as its circle, with a shadow to the lower right. */
export function drawStation(ctx: CanvasRenderingContext2D, station: Station): void {
  const r = station.radius;
  ctx.save();
  ctx.beginPath();
  ctx.arc(station.x + 3, station.y + 3, r, 0, Math.PI * 2);
  ctx.fillStyle = SHADOW;
  ctx.fill();
  ctx.translate(station.x, station.y);
  ctx.scale(r, r);
  STATION_DRAWINGS[station.type](canvasShapes(ctx, 1.2 / r, OUTLINE));
  ctx.restore();
}
