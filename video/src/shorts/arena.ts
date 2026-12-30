import { ARENA } from "@prymoris/shared";
import { DRAWINGS } from "../../../packages/client/src/scenery/drawings";
import { materialFill } from "../../../packages/client/src/scenery/materials";
import { drawMoving } from "../../../packages/client/src/scenery/moving";
import { Pen } from "../../../packages/client/src/scenery/pen";
import { TOWN_SCENERY } from "../../../packages/shared/src/sceneryPlaces";
import { random, type Ctx } from "./draw";

/** The arena of the game around (0, 0), in the units of the world, drawn anew so that it is sharp from close by. */

const HALF = { x: 300, y: 290 };
/** Pixels per unit of the ground that is painted once. */
const SHARPNESS = 6;
/** From the middle to a corner: the outside and the inside of the wall. */
const OUTSIDE = ARENA.radius;
const INSIDE = ARENA.radius - 23;

const [, [placeX, placeY], things] = TOWN_SCENERY.find(([name]) => name === "Arena")!;
const SCENERY = things.map(([type, dx, dy, look = 0, turn = 0, scale = 1]) => ({
  type, look, scale, angle: (turn * Math.PI) / 180, x: (placeX + dx + 0.5) * 10 - ARENA.x, y: (placeY + dy + 0.5) * 10 - ARENA.y,
}));

const corners = (r: number) => Array.from({ length: 6 }, (_, i) => ({ x: Math.cos((i * Math.PI) / 3) * r, y: Math.sin((i * Math.PI) / 3) * r }));
function hexagon(ctx: Ctx, r: number): void {
  ctx.beginPath();
  for (const { x, y } of corners(r)) ctx.lineTo(x, y);
  ctx.closePath();
}

function sand(ctx: Ctx): void {
  ctx.save();
  hexagon(ctx, INSIDE + 6);
  ctx.clip();
  ctx.fillStyle = "#dcc48c";
  ctx.fillRect(-HALF.x, -HALF.y, HALF.x * 2, HALF.y * 2);
  const made = materialFill(ctx, "sand", 0, 1);
  if (made) {
    ctx.fillStyle = made.fill;
    ctx.fillRect(-HALF.x, -HALF.y, HALF.x * 2, HALF.y * 2);
  }
  // Grains, which the sand of the game is too coarse for from this close.
  for (let i = 0; i < 16000; i++) {
    const [x, y] = [(random(i) - 0.5) * 420, (random(i + 0.37) - 0.5) * 380];
    ctx.fillStyle = random(i + 0.71) < 0.5 ? "rgba(120, 88, 40, 0.28)" : "rgba(255, 246, 214, 0.45)";
    const size = 0.25 + random(i + 0.13) * 0.5;
    ctx.fillRect(x, y, size, size);
  }
  // Traces of older fights.
  ctx.lineCap = "round";
  for (let i = 0; i < 26; i++) {
    const [x, y, a] = [(random(i + 60) - 0.5) * 300, (random(i + 90) - 0.5) * 270, random(i + 30) * 6.3];
    ctx.strokeStyle = "rgba(110, 80, 38, 0.2)";
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.arc(x, y, 14 + random(i) * 22, a, a + 0.8);
    ctx.stroke();
  }
  // The shadow of the wall.
  hexagon(ctx, INSIDE + 6);
  for (const [width, alpha] of [[34, 0.08], [24, 0.1], [15, 0.14]]) {
    ctx.lineWidth = width;
    ctx.strokeStyle = `rgba(60, 38, 14, ${alpha})`;
    ctx.stroke();
  }
  ctx.restore();
}

function grass(ctx: Ctx): void {
  ctx.fillStyle = "#79b84c";
  ctx.fillRect(-HALF.x, -HALF.y, HALF.x * 2, HALF.y * 2);
  ctx.lineCap = "round";
  for (let i = 0; i < 9000; i++) {
    const [x, y] = [(random(i + 7) - 0.5) * HALF.x * 2, (random(i + 7.4) - 0.5) * HALF.y * 2];
    ctx.strokeStyle = random(i + 3) < 0.5 ? "rgba(74, 130, 42, 0.5)" : "rgba(160, 212, 106, 0.5)";
    ctx.lineWidth = 0.7;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + (random(i) - 0.5) * 2, y - 2 - random(i + 1) * 2.5);
    ctx.stroke();
  }
}

/** A row of posts all around, seen from above, as the wooden walls of the town are. */
function wall(ctx: Ctx): void {
  hexagon(ctx, (OUTSIDE + INSIDE) / 2);
  ctx.lineWidth = 21;
  ctx.strokeStyle = "#2b1a0d";
  ctx.stroke();
  for (const [row, r] of [INSIDE + 6, OUTSIDE - 6].entries()) {
    const at = corners(r);
    at.forEach((from, side) => {
      const to = at[(side + 1) % 6];
      const count = Math.round(r / 9.4);
      for (let i = 0; i < count; i++) {
        const n = row * 1000 + side * 100 + i;
        const [x, y] = [from.x + ((to.x - from.x) * i) / count, from.y + ((to.y - from.y) * i) / count];
        const light = 26 + random(n) * 8;
        for (const [size, color] of [[5, "#1d1108"], [4.4, `hsl(27, 48%, ${light}%)`], [2.7, `hsl(29, 45%, ${light + 9}%)`], [1.2, `hsl(27, 45%, ${light}%)`]] as const) {
          ctx.beginPath();
          ctx.arc(x, y, size, 0, Math.PI * 2);
          ctx.fillStyle = color;
          ctx.fill();
        }
      }
    });
  }
}

let ground: HTMLCanvasElement | undefined;
function groundCanvas(): HTMLCanvasElement {
  if (ground) return ground;
  ground = document.createElement("canvas");
  ground.width = HALF.x * 2 * SHARPNESS;
  ground.height = HALF.y * 2 * SHARPNESS;
  const ctx = ground.getContext("2d")!;
  ctx.scale(SHARPNESS, SHARPNESS);
  ctx.translate(HALF.x, HALF.y);
  grass(ctx);
  sand(ctx);
  wall(ctx);
  for (const { type, look, scale, angle, x, y } of SCENERY) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle);
    ctx.scale(scale, scale);
    DRAWINGS[type].draw(new Pen(ctx, angle, scale * SHARPNESS), look);
    ctx.restore();
  }
  return ground;
}

export function drawArena(ctx: Ctx, ms: number): void {
  ctx.drawImage(groundCanvas(), -HALF.x, -HALF.y, HALF.x * 2, HALF.y * 2);
  for (const o of SCENERY) drawMoving(ctx, o, ms);
}
