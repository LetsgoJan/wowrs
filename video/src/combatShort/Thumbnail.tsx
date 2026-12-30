import { GameCanvas } from "../GameCanvas";
import { drawSymbolStone } from "../../../packages/client/src/altars";
import { bigText, glow, random, type Ctx, type Point } from "../shorts/draw";
import { drawFighter, type Look } from "../shorts/fighters";

/** The thumbnail of the short: a fire mage against an ice ranger, from very close by. Everything that counts is in the middle 4:5. */

const FIRE: Point = { x: 265, y: 1240 };
const ICE: Point = { x: 815, y: 720 };
const CLASH: Point = { x: 545, y: 985 };
/** How many times bigger than in the game. */
const SCALE = 14.5;

/** The half of the picture up to `edge` (its top or its bottom): its color, with rays out of the clash. */
function side(ctx: Ctx, w: number, h: number, edge: number, light: string, dark: string): void {
  ctx.save();
  ctx.beginPath();
  // The border runs from the upper left to the lower right, through the clash.
  ctx.moveTo(-50, CLASH.y - 420);
  ctx.lineTo(w + 50, CLASH.y + 420);
  ctx.lineTo(w + 50, edge);
  ctx.lineTo(-50, edge);
  ctx.closePath();
  ctx.clip();
  const g = ctx.createRadialGradient(CLASH.x, CLASH.y, 60, CLASH.x, CLASH.y, 1150);
  g.addColorStop(0, light);
  g.addColorStop(1, dark);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);
  ctx.translate(CLASH.x, CLASH.y);
  ctx.fillStyle = "rgba(255, 255, 255, 0.09)";
  for (let i = 0; i < 18; i++) {
    ctx.rotate((Math.PI * 2) / 18);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(1500, -120);
    ctx.lineTo(1500, 120);
    ctx.fill();
  }
  ctx.restore();
}

function fighter(ctx: Ctx, at: Point, look: Look, shotAgo: number): void {
  const angle = Math.atan2(CLASH.y - at.y, CLASH.x - at.x);
  ctx.save();
  ctx.translate(at.x, at.y);
  ctx.scale(SCALE, SCALE);
  const shot = { style: "magic", element: look.element, from: at, to: at, at: 1 - shotAgo, until: 1, hits: true } as const;
  drawFighter(ctx, { x: 0, y: 0 }, angle, look, 1, { shots: [shot], swings: [], hurtAt: [] });
  ctx.restore();
}

function drawThumbnail(ctx: Ctx, w: number, h: number): void {
  side(ctx, w, h, -200, "#6fd0ff", "#0d3d78");
  side(ctx, w, h, h + 200, "#ff8a3c", "#8c1010");
  glow(ctx, CLASH.x, CLASH.y, 430, "#ffffff", 1);
  for (let i = 0; i < 60; i++) {
    const a = random(i) * Math.PI * 2;
    const far = 110 + random(i + 200) * 330;
    ctx.strokeStyle = ["#ffffff", "#ffe08a", "#ff5a2a", "#9fe0ff"][i % 4];
    ctx.lineWidth = 7 + random(i + 300) * 12;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(CLASH.x + Math.cos(a) * far, CLASH.y + Math.sin(a) * far);
    ctx.lineTo(CLASH.x + Math.cos(a) * (far + 60), CLASH.y + Math.sin(a) * (far + 60));
    ctx.stroke();
  }
  drawSymbolStone(ctx, "ice", 215, 665, 118);
  drawSymbolStone(ctx, "fire", 865, 1290, 118);
  fighter(ctx, ICE, { element: "ice", style: "ranged" }, 0.24);
  fighter(ctx, FIRE, { element: "fire", style: "magic" }, 0.02);
  bigText(ctx, "21 CLASSES", w / 2, 400, 134, "#ffffff");
  bigText(ctx, "1 COUNTER", w / 2, 1545, 144, "#ffe08a");
}

export function Thumbnail() {
  return <GameCanvas draw={drawThumbnail} />;
}
