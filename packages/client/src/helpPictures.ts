import { drawSwing } from "./swings";
import { ELEMENT_COLORS, NPC_TYPES, WIZARD_NAME, elementMatchups, type Element } from "@wowrs/shared";
import { drawAltar, drawSymbolStone } from "./altars";
import { PLAYER_OUTLINE, drawFigure } from "./figure";
import { elementCircle, type HelpIcon, type SummaryPicture } from "./helpText";
import { drawItem } from "./itemIcons";
import { drawNpc } from "./npcSprites";

/** The pictures in the help window (see Menu in docs/DESIGN.md), drawn with the same shapes as the game. */

type Ctx = CanvasRenderingContext2D;
const DOWN = Math.PI / 2;
const GOLD = "#e8c467";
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

function player(ctx: Ctx, x: number, y: number, angle: number, element: Element, scale = 1.5): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  drawFigure(ctx, 0, 0, angle, ELEMENT_COLORS[element], PLAYER_OUTLINE);
  ctx.restore();
}

function coin(ctx: Ctx, x: number, y: number, r: number): void {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fillStyle = "#f5c542";
  ctx.fill();
  ctx.lineWidth = 1.5;
  ctx.strokeStyle = "#a87a12";
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(x, y, r * 0.62, 0, Math.PI * 2);
  ctx.stroke();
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

const SUMMARY: Record<SummaryPicture, (ctx: Ctx) => void> = {
  fight: (ctx) => {
    player(ctx, -15, 0, 0, "fire");
    drawNpc(ctx, "Goblin", 15, 0, Math.PI, 14);
    const swing = { id: "", element: "fire", x: 0, y: 0, angle: 0, range: 34, at: 0 } as const;
    drawSwing(ctx, { x: -15, y: 0, radius: 10, isNpc: false }, { swing, progress: 0.5 });
  },
  jobs: (ctx) => {
    drawItem(ctx, "fish", -22, -6, 30);
    drawItem(ctx, "ironBar", 0, 9, 28);
    coin(ctx, 23, -4, 10);
  },
  scroll: (ctx) => drawItem(ctx, "teleportScroll", 0, 0, 50),
  altar: (ctx) => {
    ctx.scale(1.25, 1.25);
    drawAltar(ctx, "ice", 0, 0);
  },
  quest: (ctx) => drawItem(ctx, "salvage", 0, 0, 50),
  heart: (ctx) => {
    ctx.beginPath();
    ctx.moveTo(0, 9);
    ctx.bezierCurveTo(-16, -2, -9, -13, 0, -5);
    ctx.bezierCurveTo(9, -13, 16, -2, 0, 9);
    ctx.fillStyle = "#43a047";
    ctx.fill();
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = "#12100e";
    ctx.stroke();
  },
  wizard: (ctx) => void drawNpc(ctx, WIZARD_NAME, 0, 0, DOWN, 10),
  death: (ctx) => {
    // A skull: a round head, a jaw and two eyes.
    ctx.fillStyle = "#e6d8b8";
    ctx.fillRect(-5, 3, 10, 7);
    ctx.beginPath();
    ctx.arc(0, -2, 9, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#1a1310";
    for (const x of [-3.6, 3.6]) {
      ctx.beginPath();
      ctx.arc(x, -1, 2.4, 0, Math.PI * 2);
      ctx.fill();
    }
    for (const x of [-2.2, 1.2]) ctx.fillRect(x, 6, 1, 4);
  },
};

export function summaryPicture(name: SummaryPicture, width: number, height: number): HTMLCanvasElement {
  return picture(width, height, SUMMARY[name]);
}

const npcRadius = (name: string) => NPC_TYPES.find((t) => t.name === name)?.radius ?? 10;

/** A creature, `scale` times as big as in the game, but never bigger than fits. */
export function creaturePicture(name: string, size: number, scale: number): HTMLCanvasElement {
  // Tails, wings and claws stick out of the ball.
  return picture(size, size, (ctx) => void drawNpc(ctx, name, 0, 0, DOWN, Math.min(npcRadius(name) * scale, size * 0.32)));
}

/** The small picture in a cell of a table. */
export function iconPicture(icon: HelpIcon): HTMLCanvasElement {
  if ("npc" in icon) return creaturePicture(icon.npc, 34, 2);
  if ("item" in icon) return picture(26, 26, (ctx) => drawItem(ctx, icon.item, 0, 0, 24));
  return picture(22, 22, (ctx) => drawSymbolStone(ctx, icon.element, 0, 0, 10));
}

/** The seven elements in a circle, with an arrow from each to the one it is strong against. */
export function elementWheel(size: number): HTMLCanvasElement {
  return picture(size, size, (ctx) => {
    const circle = elementCircle();
    const stone = size * 0.105;
    const ring = size / 2 - stone - 2;
    const at = (i: number) => {
      const a = (i / circle.length) * Math.PI * 2 - Math.PI / 2;
      return { x: Math.cos(a) * ring, y: Math.sin(a) * ring };
    };
    ctx.strokeStyle = ctx.fillStyle = GOLD;
    ctx.lineWidth = 3;
    circle.forEach((_, i) => {
      const [from, to] = [at(i), at(i + 1)];
      const d = Math.hypot(to.x - from.x, to.y - from.y);
      const [ux, uy] = [(to.x - from.x) / d, (to.y - from.y) / d];
      const gap = stone + 4;
      arrow(ctx, from.x + ux * gap, from.y + uy * gap, to.x - ux * gap, to.y - uy * gap, 10);
    });
    circle.forEach((element, i) => drawSymbolStone(ctx, element, at(i).x, at(i).y, stone));
    ctx.fillStyle = GOOD;
    ctx.textAlign = "center";
    ctx.font = "bold 24px Georgia, serif";
    ctx.fillText("+50%", 0, 2);
    ctx.fillStyle = "#e6d8b8";
    ctx.font = "14px Georgia, serif";
    ctx.fillText("damage", 0, 20);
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
      ctx.fillStyle = "#e6d8b8";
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
