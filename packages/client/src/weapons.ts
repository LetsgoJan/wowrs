import { ELEMENT_COLORS, type CombatStyle, type Element } from "@prymoris/shared";
import { mixColors, type Held } from "./figure";

/**
 * What a player holds, so that everybody sees its combat style (see Player or NPC in docs/DESIGN.md): a sword (melee),
 * a bow (ranged) or a staff (magic), with the color of its element in it. In the units of the world, for a figure in
 * the origin that faces right. Rendering only: only the ball of a player can be hit.
 */

type Point = readonly [x: number, y: number];

const BLACK = "#000000";
const WHITE = "#ffffff";
const STEEL = "#e3eaed";
const WOOD = "#a9744f";
const GRIP = "#6d4c41";
const GOLD = "#f5c542";

/** The arrow shows from this part of the pull of the bow. */
const ARROW_FROM = 0.15;

/** What a player with this style and element holds; `attack` tells what it does now. */
export function heldWeapon(style: CombatStyle, element: Element, attack: { swinging?: boolean; shot?: number } = {}): Held {
  const color = ELEMENT_COLORS[element];
  const { swinging = false, shot } = attack;
  if (style === "melee") {
    // The sword of a swing is drawn with the swing (see drawSwing).
    return { hands: [[5.5, -8], [7, 8.5]], draw: (ctx, white) => !swinging && drawSword(ctx, color, white) };
  }
  if (style === "ranged") {
    const pull = shot === undefined ? 0 : Math.min(1, shot);
    return { hands: [[13, 0], [7.5 - pull * 4, 2]], draw: (ctx, white) => drawBow(ctx, color, pull, white) };
  }
  const flash = shot === undefined ? 0 : Math.max(0, 1 - shot * 3);
  return { hands: [[5.5, -8], [7, 10.4]], draw: (ctx, white) => drawStaff(ctx, color, flash, white) };
}

/** A soft glow around a line from x1 to x2 at height y, that fades out to all sides. */
export function drawGlow(ctx: CanvasRenderingContext2D, x1: number, x2: number, y: number, color: string, alpha = 1): void {
  ctx.save();
  ctx.lineCap = "round";
  ctx.strokeStyle = mixColors(color, WHITE, 0.15);
  ctx.globalAlpha *= 0.13 * alpha;
  for (let width = 5.5; width < 17; width++) {
    ctx.beginPath();
    ctx.moveTo(x1, y);
    ctx.lineTo(x2, y);
    ctx.lineWidth = width;
    ctx.stroke();
  }
  ctx.restore();
}

function drawSword(ctx: CanvasRenderingContext2D, color: string, white: number): void {
  drawGlow(ctx, 13, 23, 8.5, color, 1 - white);
  bar(ctx, [7, 8.5], [9, 8.5], 2, mixColors(GRIP, WHITE, white), 1.3);
  shape(ctx, [[11, 6.7], [21, 6.7], [25, 8.5], [21, 10.3], [11, 10.3]], mixColors(STEEL, WHITE, white), 1.4);
  bar(ctx, [11, 4.8], [11, 12.2], 1.6, mixColors(GOLD, WHITE, white), 1);
}

/** `pull`: how far the string is back, from 0 to 1. */
function drawBow(ctx: CanvasRenderingContext2D, color: string, pull: number, white: number): void {
  const string = 7.5 - pull * 4;
  const limbs = (width: number, stroke: string) => {
    ctx.beginPath();
    ctx.moveTo(7.5, -14);
    ctx.quadraticCurveTo(20, 0, 7.5, 14);
    ctx.lineWidth = width;
    ctx.strokeStyle = stroke;
    ctx.stroke();
  };
  limbs(5, BLACK);
  limbs(2.6, mixColors(WOOD, WHITE, white));
  ctx.beginPath();
  ctx.moveTo(7.5, -14);
  ctx.lineTo(string, 1);
  ctx.lineTo(7.5, 14);
  ctx.lineWidth = 0.9;
  ctx.strokeStyle = WHITE;
  ctx.stroke();
  if (pull <= ARROW_FROM) return;
  bar(ctx, [string, 1], [string + 14, 0], 0.9, WHITE, 0.7);
  shape(ctx, [[string + 18, 0], [string + 13.5, -2.2], [string + 13.5, 2.2]], mixColors(color, WHITE, white), 0.9);
}

/** `flash`: how much the orb lights up, from 0 to 1. */
function drawStaff(ctx: CanvasRenderingContext2D, color: string, flash: number, white: number): void {
  bar(ctx, [-13, 12.5], [14, 9.5], 2.2, mixColors(WOOD, WHITE, white), 1.3);
  const [x, y] = [17, 9];
  const reach = 9 + flash * 5;
  const glow = ctx.createRadialGradient(x, y, 1, x, y, reach);
  glow.addColorStop(0, WHITE);
  glow.addColorStop(0.5, `${color}aa`);
  glow.addColorStop(1, `${color}00`);
  ctx.save();
  ctx.globalAlpha *= 1 - white;
  disc(ctx, x, y, reach, glow);
  ctx.restore();
  disc(ctx, x, y, 4.3 + flash, mixColors(color, WHITE, white));
  ctx.lineWidth = 1.4;
  ctx.strokeStyle = BLACK;
  ctx.stroke();
  disc(ctx, x - 0.8, y - 1, 1.7 + flash, WHITE);
}

function disc(ctx: CanvasRenderingContext2D, x: number, y: number, radius: number, fill: string | CanvasGradient): void {
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, Math.PI * 2);
  ctx.fillStyle = fill;
  ctx.fill();
}

/** A filled shape with a black outline. */
function shape(ctx: CanvasRenderingContext2D, points: readonly Point[], fill: string, outline: number): void {
  ctx.beginPath();
  for (const [x, y] of points) ctx.lineTo(x, y);
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.lineWidth = outline;
  ctx.strokeStyle = BLACK;
  ctx.stroke();
}

/** A stick with a black border of `edge` wide. */
function bar(ctx: CanvasRenderingContext2D, from: Point, to: Point, width: number, color: string, edge: number): void {
  for (const [w, stroke] of [[width + edge * 2, BLACK], [width, color]] as const) {
    ctx.beginPath();
    ctx.moveTo(...from);
    ctx.lineTo(...to);
    ctx.lineWidth = w;
    ctx.strokeStyle = stroke;
    ctx.stroke();
  }
}
