import type { CombatStyle } from "@prymoris/shared";

/** The pictures of the combat styles, made of simple shapes: a sword (melee), a bow (ranged) and a staff (magic). */

const METAL = "#cfd8dc";
const METAL_EDGE = "#546e7a";
const WOOD = "#8d6e63";
const WOOD_DARK = "#4e342e";
const GOLD = "#f5c542";
const ORB = "#b388ff";

/** Draws the picture of a combat style in a square of `size` around (x, y). */
export function drawStyleIcon(ctx: CanvasRenderingContext2D, style: CombatStyle, x: number, y: number, size: number): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(size / 40, size / 40);
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  if (style === "melee") drawSword(ctx);
  else if (style === "ranged") drawBow(ctx);
  else drawStaff(ctx);
  ctx.restore();
}

/** A sword pointing up and to the right. */
function drawSword(ctx: CanvasRenderingContext2D): void {
  ctx.rotate(Math.PI / 4);
  // The blade.
  ctx.beginPath();
  ctx.moveTo(-3, 6);
  ctx.lineTo(-3, -12);
  ctx.lineTo(0, -17);
  ctx.lineTo(3, -12);
  ctx.lineTo(3, 6);
  ctx.closePath();
  ctx.fillStyle = METAL;
  ctx.fill();
  ctx.lineWidth = 1.5;
  ctx.strokeStyle = METAL_EDGE;
  ctx.stroke();
  // The crossguard, the grip and the pommel.
  ctx.fillStyle = GOLD;
  ctx.fillRect(-8, 6, 16, 3.5);
  ctx.fillStyle = WOOD_DARK;
  ctx.fillRect(-2, 9.5, 4, 7);
  ctx.beginPath();
  ctx.arc(0, 18, 2.5, 0, Math.PI * 2);
  ctx.fillStyle = GOLD;
  ctx.fill();
}

/** A bow with its string and an arrow on it. */
function drawBow(ctx: CanvasRenderingContext2D): void {
  ctx.beginPath();
  ctx.arc(-6, 0, 16, -Math.PI / 2.6, Math.PI / 2.6);
  ctx.lineWidth = 3.5;
  ctx.strokeStyle = WOOD;
  ctx.stroke();
  const tip = { x: -6 + 16 * Math.cos(Math.PI / 2.6), y: 16 * Math.sin(Math.PI / 2.6) };
  ctx.beginPath();
  ctx.moveTo(tip.x, -tip.y);
  ctx.lineTo(tip.x, tip.y);
  ctx.lineWidth = 1;
  ctx.strokeStyle = "#eceff1";
  ctx.stroke();
  // The arrow.
  ctx.beginPath();
  ctx.moveTo(tip.x - 2, 0);
  ctx.lineTo(16, 0);
  ctx.lineWidth = 2;
  ctx.strokeStyle = WOOD_DARK;
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(18, 0);
  ctx.lineTo(13, -3);
  ctx.lineTo(13, 3);
  ctx.closePath();
  ctx.fillStyle = METAL;
  ctx.fill();
}

/** A staff with a glowing orb on top. */
function drawStaff(ctx: CanvasRenderingContext2D): void {
  ctx.rotate(Math.PI / 8);
  ctx.beginPath();
  ctx.moveTo(0, 18);
  ctx.lineTo(0, -8);
  ctx.lineWidth = 3.5;
  ctx.strokeStyle = WOOD;
  ctx.stroke();
  const glow = ctx.createRadialGradient(0, -13, 1, 0, -13, 9);
  glow.addColorStop(0, "#fff");
  glow.addColorStop(0.45, ORB);
  glow.addColorStop(1, "rgba(179, 136, 255, 0)");
  ctx.beginPath();
  ctx.arc(0, -13, 9, 0, Math.PI * 2);
  ctx.fillStyle = glow;
  ctx.fill();
  ctx.beginPath();
  ctx.arc(0, -13, 4.5, 0, Math.PI * 2);
  ctx.fillStyle = ORB;
  ctx.fill();
  ctx.lineWidth = 1;
  ctx.strokeStyle = "#5e35b1";
  ctx.stroke();
}
