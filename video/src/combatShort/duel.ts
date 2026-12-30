import type { Element } from "@prymoris/shared";
import { drawArena } from "../shorts/arena";
import { fadeAfter, ramp, type Ctx, type Point } from "../shorts/draw";
import { drawChange, drawFighter, drawHealth, drawLoss, drawShots, onPath, shotAt, shotThatHits, splash, type Look, type Path, type Shot, type Swing } from "../shorts/fighters";
import { damageOf } from "./rules";
import { AT, RIVAL, YOU, type Fighter } from "./timing";

/**
 * The fight between you and the rival, in the arena of the game. One fight from the first hit to the last: every hit takes its real
 * damage, but both have only 250 health, as with the health of level 50 it would take too long for a video.
 */

const HEALTH = 250;
/** How far a swing reaches in the arena. */
const SWING = 80;

const YOUR_PATH: Path = [
  [8.3, 0, 60], [14.1, -18, 62], [14.9, 34, 58], [15.7, -30, 64], [16.5, 6, 60], [17.3, 30, 62], [18, -14, 60], [18.5, -8, 58], [19.22, -24, 2], [19.7, -24, 6], [20.6, -36, 10], [21.49, -30, 8],
  [21.5, 28, 62], [22.3, -24, 50], [23.1, 22, 48], [23.8, 2, 52], [24.2, 0, 54], [24.4, -3, 59], [24.78, 0, 54], [25, 4, 62], [25.5, 34, 58], [26, 20, 54], [26.7, -22, 58], [27.6, 0, 60], [28, 0, 66],
];
const RIVAL_PATH: Path = [
  [11.1, 0, -70], [14.1, 16, -96], [15, -26, -92], [15.8, 24, -98], [16.6, 4, -94], [17.05, -4, -94], [17.3, -6, -99], [18.2, 14, -92], [18.9, -16, -72], [19.35, -22, -58], [19.6, -18, -78], [20.5, -28, -76], [21.49, -24, -78],
  [21.5, -20, -96], [22.4, 24, -100], [23.3, -6, -94], [23.65, 0, -94], [25.3, 4, -92], [25.9, -20, -96], [26.5, 16, -98], [26.85, 10, -94], [27.02, 10, -100], [27.62, 2, 4], [28, 2, 12],
];

interface Hit { on: "you" | "rival"; at: number; amount: number; element: Element; quiet?: boolean }
const look = (list: readonly Fighter[], t: number): Fighter => list.findLast((f) => f.at <= t) ?? list[0];

const yours: Shot[] = [];
const theirs: Shot[] = [];
const hits: Hit[] = [];
/** A shot of one of them that hits; `quiet`: its number is told by the texts over the fight. */
function hit(by: "you" | "rival", at: number, quiet = false): void {
  const [mine, other] = by === "you" ? [look(YOU, at), look(RIVAL, at)] : [look(RIVAL, at), look(YOU, at)];
  const ranged = mine.style === "ranged";
  if (mine.style !== "melee") {
    const shot = by === "you" ? shotThatHits(mine.style, mine.element!, YOUR_PATH, RIVAL_PATH, at) : shotThatHits(mine.style, mine.element!, RIVAL_PATH, YOUR_PATH, at);
    (by === "you" ? yours : theirs).push(shot);
  }
  hits.push({ on: by === "you" ? "rival" : "you", at, amount: damageOf(mine, other) / (ranged ? 4 : 1), element: mine.element!, quiet });
}
/** A shot that goes past the other, who is just not there any more. */
function miss(by: "you" | "rival", at: number, beside: number): void {
  const [own, other, list] = by === "you" ? [YOUR_PATH, RIVAL_PATH, YOU] : [RIVAL_PATH, YOUR_PATH, RIVAL];
  const { style, element } = look(list, at);
  if (style === "melee") return;
  const there = onPath(other, at + 0.25);
  const going = onPath(other, at + 0.35).x - onPath(other, at + 0.15).x;
  (by === "you" ? yours : theirs).push(shotAt(style, element!, own, { x: there.x - Math.sign(going || 1) * beside, y: there.y }, at));
}

// You alone, first as just a mage.
for (const [at, element, x] of [[8.75, "air", 6], [9.35, "air", -8], [10.12, "fire", 0], [10.45, "fire", -16], [10.78, "fire", 14]] as const) {
  yours.push(shotAt("magic", element, YOUR_PATH, { x, y: -100 }, at, 240));
}
// The rival alone.
for (let i = 0; i < 8; i++) theirs.push(shotAt("ranged", "ice", RIVAL_PATH, { x: Math.sin(i * 1.9) * 26, y: 100 }, 12.5 + i * 0.2));
// They try each other, and you hit with the wrong thing.
for (let at = 14.25; at < 18.3; at += 0.25) miss("rival", at, 24);
miss("you", 14.4, 30);
miss("you", 15.3, 30);
hit("you", AT.wrongHit, true);
// The right one: a dash and a swing.
hit("rival", 18.95);
hit("you", AT.rightHit, true);
for (const at of [20.1, 20.35, 20.6, 20.85, 21.1, 21.7, 21.95, 22.2, 22.45, 22.7]) miss("rival", at, 22);
// The rival changes: two hits, and there is nearly nothing left of you.
hit("rival", 24.2);
hit("rival", 24.78);
miss("rival", 25.2, 34);
// You change, the rival changes.
hit("you", 26.4);
hit("you", 26.65);
miss("you", 26.2, 20);
hit("you", 27.15);

const yourSwings: Swing[] = [{ at: AT.rightHit - 0.06, element: "fire", range: SWING }];
const theirSwings: Swing[] = [{ at: 27.62, element: "lava", range: SWING }];

function health(on: Hit["on"], t: number): number {
  const lost = hits.filter((h) => h.on === on && h.at <= t).reduce((sum, h) => sum + h.amount, 0);
  return Math.max(0, 1 - lost / HEALTH);
}

/** Where the camera looks, from one cut to the next, and how close it is. */
const CAMERA: readonly { from: number; at: readonly [x: number, y: number, zoom: number]; to: readonly [x: number, y: number, zoom: number]; until: number }[] = [
  { from: AT.gameplay, at: [0, 56, 6.4], to: [0, 50, 7.2], until: 11.1 },
  { from: AT.rival, at: [0, -52, 6.6], to: [0, -46, 7.4], until: 14.1 },
  { from: AT.counter, at: [0, 12, 4.1], to: [0, 12, 4.4], until: 18.4 },
  { from: 18.4, at: [0, 12, 4.4], to: [0, -6, 5.6], until: 19.35 },
  { from: 19.35, at: [0, -6, 5.6], to: [-4, -4, 5.9], until: 21.5 },
  { from: AT.answer, at: [0, 10, 4.2], to: [0, 15, 4.6], until: 25.5 },
  { from: 25.5, at: [0, 14, 4.4], to: [0, 17, 4.7], until: 28 },
];

const angleTo = (a: Point, b: Point) => Math.atan2(b.y - a.y, b.x - a.x);

export function drawDuel(ctx: Ctx, w: number, h: number, ms: number): void {
  const t = ms / 1000;
  if (t < AT.gameplay || t >= AT.boss) return;
  const camera = CAMERA.findLast((c) => c.from <= t)!;
  const v = ramp(t, camera.from, camera.until);
  const [x, y, zoom] = camera.at.map((a, i) => a + (camera.to[i] - a) * v);
  const shake = Math.max(...hits.map((hitNow) => (hitNow.amount > 100 ? 1 : 0.25) * fadeAfter(t, hitNow.at, 0.35)), 0) ** 2;
  ctx.save();
  ctx.translate(w / 2 + Math.sin(t * 97) * 20 * shake, h / 2 + Math.cos(t * 83) * 20 * shake);
  ctx.scale(zoom, zoom);
  ctx.translate(-x, -y);
  drawArena(ctx, ms);

  const you = onPath(YOUR_PATH, t);
  const rival = onPath(RIVAL_PATH, t);
  const alone = t < AT.rival ? "you" : t < AT.counter ? "rival" : null;
  const fighters = [
    { id: "rival", place: rival, angle: alone ? Math.PI / 2 : angleTo(rival, you), list: RIVAL, shots: theirs, swings: theirSwings },
    { id: "you", place: you, angle: alone ? -Math.PI / 2 : angleTo(you, rival), list: YOU, shots: yours, swings: yourSwings },
  ] as const;
  const shown = fighters.filter((f) => !alone || f.id === alone);
  for (const { id, place, angle, list, shots, swings } of shown) {
    const now = look(list, t);
    // Before the voice tells what the rival is, it has nothing yet.
    const known = now.at <= t && now.element;
    const as: Look = { element: known ? now.element! : "air", style: now.style, plain: !known };
    drawFighter(ctx, place, angle, as, t, { shots, swings, hurtAt: hits.filter((hitNow) => hitNow.on === id).map((hitNow) => hitNow.at) });
    for (const change of list) if (change.element) drawChange(ctx, place, change.element, t, change.at);
  }
  if (!alone) for (const { id, place } of shown) drawHealth(ctx, place, health(id, t), health(id, t - 0.3));
  drawShots(ctx, shown.flatMap((f) => f.shots), t);
  if (!alone) {
    for (const { on, at, amount, element, quiet } of hits) {
      const place = on === "you" ? you : rival;
      splash(ctx, place, element, t, at, amount > 100 ? 44 : 24);
      if (!quiet) drawLoss(ctx, place, Math.round(amount), t, at, amount > 100 ? 21 : 13);
    }
  }
  ctx.restore();

  // Darker towards the edges, so that the fight and the texts stand out.
  const edge = ctx.createRadialGradient(w / 2, h / 2, h * 0.28, w / 2, h / 2, h * 0.62);
  edge.addColorStop(0, "rgba(20, 10, 0, 0)");
  edge.addColorStop(1, "rgba(20, 10, 0, 0.55)");
  ctx.fillStyle = edge;
  ctx.fillRect(0, 0, w, h);
}
