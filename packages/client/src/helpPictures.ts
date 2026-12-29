import { NPC_TYPES, STYLE_BONUS, capitalize, elementCircle, elementMatchups } from "@prymoris/shared";
import { drawSymbolStone } from "./altars";
import { isAncientBoss } from "./ancientBoss";
import { drawAncientTree } from "./ancientTree";
import { styleCircle, type HelpIcon } from "./helpText";
import { drawItem } from "./itemIcons";
import { drawNpc } from "./npcSprites";
import { drawStyleIcon } from "./styleIcons";

/** The pictures in the help window (see Menu in docs/DESIGN.md), drawn with the same shapes as the game. */

type Ctx = CanvasRenderingContext2D;
const DOWN = Math.PI / 2;
const GOLD = "#e8c467";
const TEXT = "#e6d8b8";
const GOOD = "#8ed46a";
const BAD = "#f07a6a";

/** A canvas of this size (CSS pixels) with a drawing around its middle. */
function picture(width: number, height: number, draw: (ctx: Ctx) => void): HTMLCanvasElement {
  const canvas = document.createElement("canvas");
  const dpr = window.devicePixelRatio || 1;
  canvas.width = width * dpr;
  canvas.height = height * dpr;
  canvas.style.width = `${width}px`;
  canvas.style.height = `${height}px`;
  canvas.setAttribute("aria-hidden", "true");
  const ctx = canvas.getContext("2d")!;
  ctx.scale(dpr, dpr);
  ctx.translate(width / 2, height / 2);
  draw(ctx);
  return canvas;
}

/** A line with an arrow head at its end. */
function arrow(ctx: Ctx, x0: number, y0: number, x1: number, y1: number, head: number): void {
  const a = Math.atan2(y1 - y0, x1 - x0);
  ctx.beginPath();
  ctx.moveTo(x0, y0);
  ctx.lineTo(x1 - Math.cos(a) * head * 0.8, y1 - Math.sin(a) * head * 0.8);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  for (const turn of [-0.45, 0.45]) ctx.lineTo(x1 - Math.cos(a + turn) * head, y1 - Math.sin(a + turn) * head);
  ctx.closePath();
  ctx.fill();
}

const npcRadius = (name: string) => NPC_TYPES.find((t) => t.name === name)?.radius ?? 10;

/** A creature, `scale` times as big as in the game, but never bigger than fits. */
export function creaturePicture(name: string, size: number, scale: number): HTMLCanvasElement {
  // The roots of the great tree stick out far.
  if (isAncientBoss({ name })) return picture(size, size, (ctx) => drawAncientTree(ctx, 0, 0, size * 0.34));
  // Tails, wings and claws stick out of the ball.
  return picture(size, size, (ctx) => void drawNpc(ctx, name, 0, 0, DOWN, Math.min(npcRadius(name) * scale, size * 0.32)));
}

/** The small picture in a cell of a table. */
export function iconPicture(icon: HelpIcon): HTMLCanvasElement {
  if ("npc" in icon) return creaturePicture(icon.npc, 34, 2);
  if ("item" in icon) return picture(26, 26, (ctx) => drawItem(ctx, icon.item, 0, 0, 24));
  if ("style" in icon) return picture(22, 22, (ctx) => drawStyleIcon(ctx, icon.style, 0, 0, 18));
  return picture(22, 22, (ctx) => drawSymbolStone(ctx, icon.element, 0, 0, 10));
}

/** Places in a circle, the first at the top, with an arrow from each to the next. `gap`: from a place to its arrows. */
function arrowCircle(ctx: Ctx, count: number, ring: number, gap: number): { x: number; y: number }[] {
  const places = Array.from({ length: count }, (_, i) => {
    const a = (i / count) * Math.PI * 2 - Math.PI / 2;
    return { x: Math.cos(a) * ring, y: Math.sin(a) * ring };
  });
  ctx.strokeStyle = ctx.fillStyle = GOLD;
  ctx.lineWidth = 3;
  places.forEach((from, i) => {
    const to = places[(i + 1) % count];
    const d = Math.hypot(to.x - from.x, to.y - from.y);
    const [ux, uy] = [(to.x - from.x) / d, (to.y - from.y) / d];
    arrow(ctx, from.x + ux * gap, from.y + uy * gap, to.x - ux * gap, to.y - uy * gap, 10);
  });
  return places;
}

/** "+50% damage", in the middle of a circle. */
function bonusText(ctx: Ctx, bonus: string, y: number): void {
  ctx.textAlign = "center";
  ctx.fillStyle = GOOD;
  ctx.font = "bold 24px Georgia, serif";
  ctx.fillText(bonus, 0, y);
  ctx.fillStyle = TEXT;
  ctx.font = "14px Georgia, serif";
  ctx.fillText("damage", 0, y + 18);
}

/** The seven elements in a circle, with an arrow from each to the one it is strong against. */
export function elementWheel(size: number): HTMLCanvasElement {
  return picture(size, size, (ctx) => {
    const circle = elementCircle();
    const stone = size * 0.105;
    const places = arrowCircle(ctx, circle.length, size / 2 - stone - 2, stone + 4);
    circle.forEach((element, i) => drawSymbolStone(ctx, element, places[i].x, places[i].y, stone));
    bonusText(ctx, "+50%", 2);
  });
}

/** The combat triangle: the three combat styles, with an arrow from each to the one it deals more damage to. */
export function styleTriangle(size: number): HTMLCanvasElement {
  return picture(size, size, (ctx) => {
    const circle = styleCircle();
    const disc = size * 0.105;
    // A triangle reaches less far down than up.
    ctx.translate(0, size * 0.06);
    const places = arrowCircle(ctx, circle.length, size * 0.4, disc + 5);
    circle.forEach((style, i) => {
      const { x, y } = places[i];
      ctx.beginPath();
      ctx.arc(x, y, disc, 0, Math.PI * 2);
      ctx.fillStyle = "#33271d";
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.strokeStyle = "#a8946a";
      ctx.stroke();
      drawStyleIcon(ctx, style, x, y, disc * 1.5);
      ctx.fillStyle = TEXT;
      ctx.font = "14px Georgia, serif";
      ctx.textAlign = i === 0 ? "left" : "center";
      const [dx, dy] = i === 0 ? [disc + 6, 0] : [0, disc + 15];
      ctx.fillText(capitalize(style), x + dx, y + dy);
    });
    bonusText(ctx, `+${Math.round((STYLE_BONUS - 1) * 100)}%`, 10);
  });
}

/**
 * The +25% bonuses, with a row for every element (in the order of the circle): on the left the two that deal
 * more damage to it, on the right the two it deals more damage to.
 */
export function elementRows(width: number, height: number): HTMLCanvasElement {
  return picture(width, height, (ctx) => {
    const circle = elementCircle();
    const head = 32;
    const row = (height - head) / circle.length;
    const stone = row / 2 - 1;
    const small = stone * 0.86;
    const outer = width / 2 - small - 1;
    const inner = outer - small * 2 - 3;
    ctx.textAlign = "center";
    for (const [side, color, label] of [[-1, BAD, "takes"], [1, GOOD, "deals"]] as const) {
      const middle = (side * (inner + outer)) / 2;
      ctx.fillStyle = TEXT;
      ctx.font = "14px Georgia, serif";
      ctx.fillText(label, middle, -height / 2 + 11);
      ctx.fillStyle = color;
      ctx.font = "bold 16px Georgia, serif";
      ctx.fillText("+25%", middle, -height / 2 + 27);
    }
    circle.forEach((element, i) => {
      const y = -height / 2 + head + row * (i + 0.5);
      const { strongAgainst, weakAgainst } = elementMatchups(element);
      const [near, far] = [stone + 4, inner - small - 4];
      ctx.lineWidth = 2.5;
      ctx.strokeStyle = ctx.fillStyle = BAD;
      arrow(ctx, -far, y, -near, y, 8);
      ctx.strokeStyle = ctx.fillStyle = GOOD;
      arrow(ctx, near, y, far, y, 8);
      drawSymbolStone(ctx, element, 0, y, stone);
      weakAgainst.plus25.forEach((e, n) => drawSymbolStone(ctx, e, n ? -inner : -outer, y, small));
      strongAgainst.plus25.forEach((e, n) => drawSymbolStone(ctx, e, n ? outer : inner, y, small));
    });
  });
}
