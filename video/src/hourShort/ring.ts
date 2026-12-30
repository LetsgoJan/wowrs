import { drawItem } from "../../../packages/client/src/itemIcons";
import { drawArena } from "../shorts/arena";
import { bigText, clamp01, fadeAfter, glow, mix, pop, ramp, type Ctx, type Point } from "../shorts/draw";
import { drawFighter, drawHealth, onPath, splash, type Look, type Path, type Shot } from "../shorts/fighters";
import { drawProjectiles } from "../../../packages/client/src/projectiles";
import { edges, flash, wave } from "./fight";
import { along, angleTo, flown, type Pace } from "./flight";
import { AT } from "./timing";

/** What the ring of The Stopped Hour does: out in the arena of the town, two others are about to win. */

const GOLD = "#ffd76a";

/** The ring, with light around it. */
export function drawRing(ctx: Ctx, at: Point, size: number, t: number): void {
  if (size <= 0) return;
  glow(ctx, at.x, at.y, size * 1.5, GOLD, 0.85);
  ctx.save();
  ctx.translate(at.x, at.y);
  ctx.rotate(t * 0.5);
  ctx.fillStyle = "rgba(255, 232, 160, 0.4)";
  for (let i = 0; i < 10; i++) {
    ctx.rotate((Math.PI * 2) / 10);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(size * 1.35, -size * 0.12);
    ctx.lineTo(size * 1.35, size * 0.12);
    ctx.fill();
  }
  ctx.restore();
  drawItem(ctx, "timeStopper", at.x, at.y, size);
}

const FIRE: Look = { element: "fire", style: "ranged" };
const FOES: readonly { look: Look; path: Path }[] = [
  { look: { element: "lava", style: "magic" }, path: [[26.9, -44, -74], [28.3, -34, -80], [29.6, -46, -72], [31.7, -36, -78]] },
  { look: { element: "nature", style: "magic" }, path: [[26.9, 44, -78], [28.2, 52, -70], [29.7, 40, -80], [31.7, 48, -72]] },
];
const YOU: Path = [[26.9, 0, 50], [27.6, -8, 54], [28.35, 0, 50], [31.7, 0, 52]];
/** Bending the time: what flies at you slows down, hangs still, and then goes on. */
const PACE: Pace = [[0, 1], [AT.bent, 0.25], [28.55, 0.05], [AT.save, 0.3], [30.05, 1]];
const SPEED = 210;
const BALLS = Array.from({ length: 12 }, (_, i) => {
  const at = 27.92 + i * 0.036;
  const foe = FOES[i % 2];
  const from = onPath(foe.path, at);
  const to = onPath(YOU, AT.bent);
  const a = angleTo(from, { x: to.x + ((i % 3) - 1) * 9, y: to.y });
  return { at, from: along(from, a, 10), a, far: Math.hypot(to.x - from.x, to.y - from.y) - 24, element: foe.look.element };
});
const balls = (t: number) => BALLS.filter((b) => t >= b.at).map((b) => ({ ...b, gone: SPEED * flown(PACE, b.at, t) })).filter((b) => b.gone < b.far);
/** When each of them comes through: the first one is the deadly one, the others break on the light. */
const ARRIVE = BALLS.map((b) => {
  let t = b.at;
  while (SPEED * flown(PACE, b.at, t) < b.far && t < 33) t += 1 / 120;
  return t;
});
const DEADLY = Math.min(...ARRIVE.filter((at) => at > AT.bent));

/** The face of a clock in light, around the player. */
function dial(ctx: Ctx, at: Point, r: number, t: number, alpha: number): void {
  if (r <= 0 || alpha <= 0) return;
  ctx.save();
  ctx.globalAlpha *= alpha;
  ctx.translate(at.x, at.y);
  ctx.fillStyle = "rgba(255, 222, 130, 0.2)";
  ctx.strokeStyle = GOLD;
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  for (let i = 0; i < 12; i++) {
    ctx.rotate(Math.PI / 6);
    ctx.fillStyle = GOLD;
    ctx.fillRect(r * 0.84, -r * 0.014, r * (i % 3 ? 0.08 : 0.13), r * 0.028);
  }
  for (const [turn, l, width] of [[t * 5, 0.76, 1.3], [t * 0.7, 0.52, 2]]) {
    ctx.save();
    ctx.rotate(turn);
    ctx.lineWidth = width;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(r * l, 0);
    ctx.stroke();
    ctx.restore();
  }
  ctx.restore();
}

export function drawBending(ctx: Ctx, w: number, h: number, ms: number): void {
  const t = ms / 1000;
  if (t < AT.bend || t >= AT.think) return;
  const you = onPath(YOU, t);
  const slow = ramp(t, AT.bent - 0.05, AT.bent + 0.25) * (1 - ramp(t, AT.save, 30));
  const saved = ramp(t, DEADLY, DEADLY + 0.15);
  const zoom = mix(5, 5.6, ramp(t, AT.bend, 29)) + 1.1 * ramp(t, DEADLY, DEADLY + 0.4);
  const shake = fadeAfter(t, DEADLY, 0.45);
  ctx.save();
  ctx.translate(w / 2 + Math.sin(t * 97) * 26 * shake, h / 2 - 75 + Math.cos(t * 83) * 26 * shake);
  ctx.scale(zoom, zoom);
  ctx.translate(0, mix(18, -14, saved));
  drawArena(ctx, ms);
  if (slow > 0) {
    ctx.fillStyle = `rgba(40, 70, 130, ${0.42 * slow})`;
    ctx.fillRect(-300, -290, 600, 580);
  }
  if (saved > 0) {
    ctx.fillStyle = `rgba(38, 14, 0, ${0.5 * saved})`;
    ctx.fillRect(-300, -290, 600, 580);
  }
  dial(ctx, you, 58 * pop(t, AT.bent, 11), t, slow);
  dial(ctx, you, 32 * pop(t, DEADLY, 9), t, saved);
  const shots = (n: number): Shot[] => BALLS.filter((_, i) => i % 2 === n).map((b) => ({ style: "magic", element: b.element, from: b.from, to: b.from, at: b.at, until: b.at, hits: true }));
  FOES.forEach(({ look, path }, i) => {
    const place = onPath(path, t);
    drawFighter(ctx, place, angleTo(place, you), look, t, { shots: shots(i), swings: [], hurtAt: [] });
    drawHealth(ctx, place, 0.8 - i * 0.2, 0.8 - i * 0.2);
  });
  if (saved) glow(ctx, you.x, you.y, 60, GOLD, 0.6 + 0.3 * Math.sin(t * 12));
  drawFighter(ctx, you, -Math.PI / 2, FIRE, t, { shots: [], swings: [], hurtAt: [DEADLY, ...ARRIVE.filter((at) => at < AT.bent)] });
  const left = t >= DEADLY ? 0.03 : 0.34;
  drawHealth(ctx, you, left, t < DEADLY + 0.35 ? 0.34 : left);
  const now = balls(t);
  for (const b of now) {
    const p = along(b.from, b.a, b.gone);
    for (let i = 1; i < 7; i++) glow(ctx, p.x - Math.cos(b.a) * i * 5, p.y - Math.sin(b.a) * i * 5, 14 - i * 1.6, b.element === "lava" ? "#ff5a2a" : "#7be06a", 0.4 - i * 0.05);
  }
  drawProjectiles(ctx, now.map((b) => ({ ...along(b.from, b.a, b.gone), dx: Math.cos(b.a), dy: Math.sin(b.a), from: b.from, style: "magic" as const, element: b.element })));
  BALLS.forEach((b, i) => splash(ctx, along(b.from, b.a, b.far), b.element, t, ARRIVE[i], 26));
  wave(ctx, you, t, AT.bent, 0.6, 190, GOLD);
  wave(ctx, you, t, DEADLY, 0.7, 190, "#fff3c4");
  if (t >= DEADLY) bigText(ctx, "1 HP", you.x + 24, you.y - 14, 15, "#ff5a4a", 1.6 - 0.6 * pop(t, DEADLY, 14), "left");
  ctx.restore();
  edges(ctx, w, h, saved ? "120, 60, 0" : slow > 0.5 ? "10, 20, 60" : "20, 10, 0", 0.6);

  // The ring itself, as something that was won.
  const card = pop(t, AT.bend + 0.05) * (1 - ramp(t, 29.2, 29.4));
  if (card > 0.01) {
    ctx.save();
    ctx.translate(w / 2, 235);
    ctx.scale(card, card);
    drawRing(ctx, { x: 0, y: 0 }, 200, t);
    bigText(ctx, "TIME STOPPER", 0, 160, 74, GOLD);
    ctx.restore();
  }
  flash(ctx, w, h, fadeAfter(t, AT.bend, 0.25) + 0.6 * fadeAfter(t, DEADLY, 0.3) + 0.3 * fadeAfter(t, AT.bent, 0.25) + clamp01((t - AT.think + 0.08) / 0.08), "255, 244, 214");
}
export { DEADLY };
