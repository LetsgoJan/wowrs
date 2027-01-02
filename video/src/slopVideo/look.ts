import { clamp01, mix, pop, ramp, shake, type Ctx } from "../shorts/draw";
import { ANTON, big } from "./props";
import { said } from "./times";

/** What comes back in the whole video: the stamp, the labels with a date, texts and the code editor. */

export type Draw = (ctx: Ctx, w: number, h: number, t: number) => void;
export interface Scene { from: number; draw: Draw }
/** A scene from a line on, or from some words in it. */
export const scene = (id: string, draw: Draw, words = ""): Scene => ({ from: said(id, words), draw });

export const INK = "#14161d";
export const PAPER = "#f3ead6";
export const MONO = 'Consolas, "Courier New", monospace';
export const SANS = '"Segoe UI", Arial, sans-serif';

export function fill(ctx: Ctx, w: number, h: number, color = INK, alpha = 1): void {
  ctx.save();
  ctx.globalAlpha *= clamp01(alpha);
  ctx.fillStyle = color;
  ctx.fillRect(0, 0, w, h);
  ctx.restore();
}
export function faded(ctx: Ctx, alpha: number, draw: () => void): void {
  if (alpha <= 0) return;
  ctx.save();
  ctx.globalAlpha *= clamp01(alpha);
  draw();
  ctx.restore();
}
export function panel(ctx: Ctx, x: number, y: number, w: number, h: number, color: string, edge = "rgba(255, 255, 255, 0.16)", round = 16): void {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, round);
  ctx.fillStyle = color;
  ctx.fill();
  ctx.lineWidth = 3;
  ctx.strokeStyle = edge;
  ctx.stroke();
}
export function words(ctx: Ctx, text: string, x: number, y: number, size: number, color: string, { font = SANS, align = "left" as CanvasTextAlign, weight = 600 } = {}): void {
  ctx.font = `${weight} ${size}px ${font}`;
  ctx.textAlign = align;
  ctx.textBaseline = "middle";
  ctx.fillStyle = color;
  ctx.fillText(text, x, y);
}
/** The label of an old version. */
export function tag(ctx: Ctx, text: string): void {
  ctx.save();
  ctx.font = `700 36px ${SANS}`;
  const width = ctx.measureText(text).width + 56;
  panel(ctx, 50, 50, width, 66, "rgba(15, 17, 24, 0.86)", "#e8c467", 33);
  words(ctx, text, 78, 84, 36, "#ffe9b0", { weight: 700 });
  ctx.restore();
}
/** The stamp that comes down on a first version. */
export function stamp(ctx: Ctx, t: number, at: number, x: number, y: number, size: number, turn = -0.16, alpha = 1): void {
  if (t < at || alpha <= 0) return;
  const down = ramp(t, at, at + 0.14);
  ctx.save();
  ctx.globalAlpha *= clamp01(down * 1.5) * alpha;
  ctx.translate(x, y);
  ctx.rotate(turn);
  ctx.scale(mix(2.6, 1, down), mix(2.6, 1, down));
  ctx.font = `400 ${size * 1.12}px "${ANTON}"`;
  const half = ctx.measureText("AI SLOP").width / 2 + size * 0.3;
  ctx.fillStyle = "rgba(255, 244, 236, 0.88)";
  ctx.strokeStyle = "#d3212d";
  ctx.lineWidth = size * 0.11;
  ctx.beginPath();
  ctx.roundRect(-half, -size * 0.72, half * 2, size * 1.44, size * 0.16);
  ctx.fill();
  ctx.stroke();
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillStyle = "#d3212d";
  ctx.fillText("AI SLOP", 0, size * 0.05);
  ctx.restore();
}
/** A red circle drawn by hand around what is wrong. */
export function circled(ctx: Ctx, t: number, at: number, x: number, y: number, rx: number, ry = rx, until = Infinity): void {
  if (t < at || t > until) return;
  ctx.save();
  ctx.strokeStyle = "#ff2f3c";
  ctx.lineWidth = 12;
  ctx.lineCap = "round";
  ctx.shadowColor = "rgba(0, 0, 0, 0.6)";
  ctx.shadowBlur = 10;
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, -0.12, -1.9, -1.9 + 6.6 * ramp(t, at, at + 0.35));
  ctx.stroke();
  ctx.restore();
}
/** Lines of big words that pop up at their own moment. */
export function slogan(ctx: Ctx, t: number, w: number, rows: readonly { text: string; at: number; y: number; size: number; color?: string }[]): void {
  for (const { text, at, y, size, color = "#ffffff" } of rows) big(ctx, text, w / 2, y, size, color, pop(t, at));
}

/** Code of the game, for the editor. */
const CODE = [
  "export function damageOf(attacker: Ball, target: Ball): number {", "  const bonus = elementBonus(attacker.element, target.element);",
  "  const style = styleBonus(attacker.style, target.style);", "  const armour = armourAgainst(target, attacker.element);",
  "  return Math.round(attacker.attack * bonus * style * (1 - armour));", "}", "", "export class World {", "  private readonly balls = new Map<string, Ball>();",
  "  private readonly bullets: Bullet[] = [];", "", "  constructor(private readonly map: GameMap) {", "    for (const spawn of map.spawns) this.addNpc(spawn);", "  }", "",
  "  tick(now: number): void {", "    for (const ball of this.balls.values()) {", "      moveBall(ball, this.map, TICK_MS);", "      if (ball.isNpc) decideNpc(ball, this.nearby(ball));", "    }",
  "    fight(this.balls, now);", "    regenerate(this.balls, now);", "    respawnDead(this.balls, now);", "  }", "}",
];
const WRONG = "  return attacker.attack * bonus + style - armour;";

export interface Editor { x: number; y: number; w: number; h: number; lines: number; checked: number; scroll?: number; wrong?: "red" | "good" | null; title?: string }
export function editor(ctx: Ctx, { x, y, w, h, lines, checked, scroll = 0, wrong = null, title = "damage.ts" }: Editor): void {
  ctx.save();
  panel(ctx, x, y, w, h, "#1e2230", "#3b4258");
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 16);
  ctx.clip();
  ctx.fillStyle = "#2a3042";
  ctx.fillRect(x, y, w, 54);
  ["#ff5f57", "#febc2e", "#28c840"].forEach((color, i) => {
    ctx.beginPath();
    ctx.arc(x + 32 + i * 32, y + 27, 10, 0, Math.PI * 2);
    ctx.fillStyle = color;
    ctx.fill();
  });
  words(ctx, title, x + 140, y + 28, 24, "#aeb8d4", { font: MONO });
  ctx.beginPath();
  ctx.rect(x, y + 54, w, h - 54);
  ctx.clip();
  const first = Math.max(0, Math.floor(scroll));
  for (let i = first; i < Math.min(lines, first + h / 40 + 1); i++) {
    const top = y + 92 + (i - scroll) * 40;
    const bad = wrong && i === 4;
    if (bad) {
      ctx.fillStyle = wrong === "red" ? "rgba(255, 60, 70, 0.3)" : "rgba(80, 220, 120, 0.25)";
      ctx.fillRect(x, top - 20, w, 40);
    }
    words(ctx, String(i + 1), x + 62, top, 22, "#56607c", { font: MONO, align: "right" });
    words(ctx, bad && wrong === "red" ? WRONG : CODE[i % CODE.length], x + 88, top, 25, i % 7 === 0 ? "#8fb8ff" : i % 3 === 0 ? "#c6e48b" : "#dfe4f2", { font: MONO, weight: 500 });
    if (i < checked) words(ctx, "✓", x + w - 50, top, 32, "#5fe08a", { align: "center", weight: 900 });
  }
  ctx.restore();
}
/** Moves the picture for a stamp or a hit. */
export const bump = (ctx: Ctx, t: number, at: number, strength = 16) => shake(ctx, t, at, strength);
