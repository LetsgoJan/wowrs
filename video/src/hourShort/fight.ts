import type { HourShot, Mark } from "@prymoris/shared";
import { bigText, clamp01, fadeAfter, glow, mix, pop, ramp, random, type Ctx, type Point } from "../shorts/draw";
import { drawFighter, onPath, splash, type Look, type Path, type Shot } from "../shorts/fighters";
import { along, angleTo, flown, inTheAir, inTheDark, type Bullet, type Pace } from "./flight";
import { drawStage, type Boss, type Stage } from "./hall";
import { AT } from "./timing";

/** The fight with The Stopped Hour, scene by scene. Places are from the middle of the clock on the floor. */

const FIRE: Look = { element: "fire", style: "ranged" };
const UP = -Math.PI / 2;
const DOWN = Math.PI / 2;
const ARROW = 520;

/** A volley of splinters of his, next to each other. */
const volley = (from: Point, a: number, count: number, spread: number, at: number, speed: number, out = 52): Bullet[] =>
  Array.from({ length: count }, (_, i) => {
    const b = a + (i - (count - 1) / 2) * spread;
    return { from: along(from, b, out), a: b, speed, at, reach: 620, element: "ice" as const };
  });
/** One arrow of the player, that is gone where it hits. */
const arrow = (from: Point, a: number, at: number, until?: number, reach = 620): Bullet => ({ from: along(from, a, 20), a, speed: ARROW, at, reach, mine: true, element: "fire", ...(until ? { until } : {}) });
/** That the bow is used, for the figure of the player. */
const drawn = (bullets: readonly Bullet[]): Shot[] => bullets.filter((b) => b.mine).map((b) => ({ style: "ranged", element: b.element, from: b.from, to: b.from, at: b.at, until: b.at, hits: true }));

/** Where somebody was a moment ago, as faint pictures: for a dash. */
function trail(ctx: Ctx, path: Path, t: number, angle: number, size: number): void {
  for (let i = 5; i > 0; i--) {
    const [then, now] = [onPath(path, t - i * 0.035), onPath(path, t)];
    if (Math.hypot(then.x - now.x, then.y - now.y) < 7) continue;
    ctx.save();
    ctx.globalAlpha = 0.32 - i * 0.05;
    ctx.translate(then.x, then.y);
    ctx.scale(size, size);
    drawFighter(ctx, { x: 0, y: 0 }, angle, FIRE, t, { shots: [], swings: [], hurtAt: [] });
    ctx.restore();
  }
}

function flash(ctx: Ctx, w: number, h: number, alpha: number, color = "235, 250, 255"): void {
  if (alpha <= 0) return;
  ctx.fillStyle = `rgba(${color}, ${alpha})`;
  ctx.fillRect(0, 0, w, h);
}

/** A ring that runs out over the floor: the time stops, or goes on. */
function wave(ctx: Ctx, at: Point, t: number, from: number, seconds: number, reach: number, color: string, inward = false): void {
  const v = (t - from) / seconds;
  if (v <= 0 || v >= 1) return;
  const r = reach * (inward ? 1 - v : 1 - (1 - v) ** 2);
  ctx.save();
  ctx.globalAlpha = 0.9 * (inward ? v : 1 - v);
  ctx.strokeStyle = color;
  for (const [out, width] of [[0, 9], [-16, 4], [-30, 2]]) {
    ctx.lineWidth = width;
    ctx.beginPath();
    ctx.arc(at.x, at.y, Math.max(0, r + out), 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.restore();
}

/** Darker towards the edges of the picture. */
function edges(ctx: Ctx, w: number, h: number, color = "2, 10, 20", strength = 0.75): void {
  const g = ctx.createRadialGradient(w / 2, h * 0.47, h * 0.26, w / 2, h * 0.47, h * 0.62);
  g.addColorStop(0, `rgba(${color}, 0)`);
  g.addColorStop(1, `rgba(${color}, ${strength})`);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);
}

/** The time runs back: lines over the picture, and the sign of a recorder. */
function rewinding(ctx: Ctx, w: number, h: number, t: number, from: number, to: number): void {
  if (t < from || t >= to) return;
  ctx.save();
  for (let i = 0; i < 26; i++) {
    const y = ((random(i) * h + (t - from) * (900 + random(i + 50) * 2600)) % h + h) % h;
    ctx.fillStyle = `rgba(190, 235, 255, ${0.05 + random(i + 9) * 0.13})`;
    ctx.fillRect(0, y, w, 2 + random(i + 20) * 9);
  }
  const blink = 0.8 + 0.2 * Math.sin((t - from) * 16);
  ctx.globalAlpha = blink * ramp(t, from, from + 0.1);
  ctx.fillStyle = "#ffffff";
  ctx.strokeStyle = "#0b0d16";
  ctx.lineWidth = 14;
  ctx.lineJoin = "round";
  for (const x of [w / 2 - 78, w / 2 + 62]) {
    ctx.beginPath();
    ctx.moveTo(x + 68, 170);
    ctx.lineTo(x - 52, 240);
    ctx.lineTo(x + 68, 310);
    ctx.closePath();
    ctx.stroke();
    ctx.fill();
  }
  ctx.restore();
}

// "This boss can stop time. And even turn it back!"

const HOOK_PACE: Pace = [[-2, 1], [AT.stop, 0], [AT.turnBack, -1.6]];
const HOOK_BOSS: Path = [[0, 0, -118], [0.7, 6, -112], [1.4, -30, -104], [2.2, 24, -112], [3.41, 0, -118]];
const HOOK_YOU: Path = [[0, 0, 116], [0.4, -26, 110], [0.8, -34, 104], [1.15, 12, 84], [1.5, 40, 112], [1.9, 2, 118], [2.4, -30, 110], [3, 26, 108], [3.41, 0, 116]];
const HOOK_BULLETS: Bullet[] = [
  ...[-0.75, -0.5, -0.25, 0, 0.25, 0.5].flatMap((at, i) => volley({ x: 0, y: -116 }, DOWN + (i % 2 ? 0.07 : -0.03), 9, 0.17, at, 270)),
  ...[-0.02, 0.12, 0.26, 0.4, 0.54].map((at, i) => arrow(onPath(HOOK_YOU, Math.max(0, at)), UP + [0.34, -0.3, 0.2, -0.2, 0.06][i], at)),
];

function hook(ctx: Ctx, w: number, h: number, t: number, close: boolean): void {
  const [boss, you] = [onPath(HOOK_BOSS, t), onPath(HOOK_YOU, t)];
  const push = ramp(t, AT.stop, AT.turnBack);
  const stopped = (close || t >= AT.stop) && t < AT.turnBack;
  // The other opening begins with the picture that stands still, close to the player.
  const camera = close
    ? ([mix(you.x, 0, ramp(t, 0.5, 1.5)), mix(you.y - 10, -14, ramp(t, 0.5, 1.5)), mix(6.6, 3, ramp(t, 0.5, 1.6))] as const)
    : ([0, mix(0, -8, push), mix(2.95, 3.35, push) - 0.35 * ramp(t, 2.2, 2.6)] as const);
  const flashes = close ? 0 : fadeAfter(t, AT.stop, 0.28);
  drawStage(ctx, w, h, {
    t, camera,
    shake: 0.7 * flashes + 0.25 * (t > AT.turnBack ? 1 : 0),
    boss: { ...boss, faces: angleTo(boss, you), form: "splinters" },
    you: { ...you, angle: angleTo(you, boss), look: FIRE, shots: drawn(HOOK_BULLETS) },
    shots: inTheAir(HOOK_BULLETS, HOOK_PACE, close ? Math.max(t, AT.stop) : t),
    hour: { ...(stopped ? { stop: { from: 0, until: 3680, x: 0, y: -118, element: "ice" } } : {}), ...(t >= AT.turnBack ? { back: { until: 0 } } : {}) },
    over: (c) => {
      if (!close) wave(c, boss, t, AT.stop - 0.05, 0.6, 420, "#bff3ff");
      wave(c, boss, t, AT.turnBack, 0.7, 420, "#ffffff", true);
    },
  });
  edges(ctx, w, h);
  flash(ctx, w, h, 0.55 * flashes);
  rewinding(ctx, w, h, t, AT.turnBack, AT.freeze);
}

// "When time stops, every bullet freezes mid-air. And then... they all come at you at once. Then he turns back time."

/** Where the player stands when the time goes on: all splinters point at it. */
const TRAP: Point = { x: 0, y: 52 };
const RING = 158;
const TRAP_PACE: Pace = [[0, 1], [AT.frozen, 0], [AT.letGo, 0.07], [AT.atOnce, 1.7], [9.1, 1.1], [AT.rewind, -1.5]];
const CIRCLE_FROM = 4.25;
const CIRCLE_TO = 6.75;
/** He walks all around the player, that is caught in the middle of it. */
const circling = (t: number): Point => along(TRAP, UP - Math.PI * 2 * ramp(t, CIRCLE_FROM, CIRCLE_TO), RING);
const TRAP_YOU: Path = [
  [3.41, 30, 96], [3.9, -26, 80], [4.4, 10, 48], [4.9, -16, 62], [5.4, 14, 44], [6, -10, 56], [6.6, 4, 50], [7.4, 0, 52], [8.38, 0, 52], [8.62, -98, 112], [9, -86, 108], [9.6, 24, 118], [10.3, -20, 124], [10.9, 30, 116], [11.7, 0, 122],
];
const TRAP_BOSS_LATER: Path = [[8.4, 0, -106], [9.1, 26, -112], [9.5, -16, -118], [10, 0, -112], [10.6, 0, -112], [11.2, 26, -104], [11.7, 0, -96]];
const trapBoss = (t: number): Point => (t < 8.4 ? circling(t) : onPath(TRAP_BOSS_LATER, t));
const TRAP_BULLETS: Bullet[] = [
  ...[3.1, 3.4, 3.7, 3.95].flatMap((at, i) => volley(circling(0), angleTo(circling(0), onPath(TRAP_YOU, at)), 5, 0.2, at, i === 3 ? 330 : 240))
    // None of them hangs where the player is caught.
    .filter((b) => { const at = along(b.from, b.a, b.speed * flown(TRAP_PACE, b.at, AT.letGo)); return Math.hypot(at.x - TRAP.x, at.y - TRAP.y) > 60; }),
  // What he throws while the time stands still hangs where he threw it.
  ...Array.from({ length: 58 }, (_, i): Bullet => {
    const at = CIRCLE_FROM + 0.12 + (i / 58) * (CIRCLE_TO - CIRCLE_FROM - 0.2);
    const his = circling(at);
    const aside = angleTo(TRAP, his) + (random(i + 3) - 0.5) * 0.16;
    const from = along(TRAP, aside, 74 + random(i) * 46);
    const to = { x: TRAP.x + (random(i + 70) - 0.5) * 14, y: TRAP.y + (random(i + 140) - 0.5) * 14 };
    return { from, a: angleTo(from, to), speed: 270, at, reach: 620, element: "ice" };
  }),
];
/** Arrows that miss him, and come back into his back. */
const LOST = [9, 9.12, 9.24, 9.36, 9.48, 9.6].map((at, i) => {
  const from = onPath(TRAP_YOU, at);
  return arrow(from, angleTo(from, { x: [-52, 50, -46, 48, 44, -44][i], y: -112 }), at);
});
const HOME = [10.42, 10.55, 10.68, 10.8];

function trap(ctx: Ctx, w: number, h: number, t: number): void {
  const [boss, you] = [trapBoss(t), onPath(TRAP_YOU, t)];
  const stopped = t >= AT.frozen && t < AT.letGo;
  const back = t >= AT.rewind;
  const tense = ramp(t, 6.4, 8.3) * (1 - ramp(t, 8.4, 8.6));
  const bullets = [...TRAP_BULLETS, ...LOST];
  const heart = tense * Math.max(0, Math.sin(t * 9)) ** 6;
  const angle = angleTo(you, boss);
  drawStage(ctx, w, h, {
    t,
    camera: [mix(0, 0, tense), mix(mix(0, 40, ramp(t, 4.1, 4.8)), 4, ramp(t, 8.4, 9)), 2.85 + 1.75 * tense + 0.15 * heart + 0.2 * ramp(t, 9.9, 11.6)],
    shake: 0.8 * fadeAfter(t, 8.72, 0.5) + 0.5 * fadeAfter(t, AT.frozen, 0.2) + (back ? 0.22 : 0),
    boss: { ...boss, faces: angleTo(boss, you), form: "splinters" },
    you: { ...you, angle, look: FIRE, shots: drawn(LOST) },
    shots: inTheAir(bullets, TRAP_PACE, t),
    hour: { ...(stopped ? { stop: { from: 0, until: AT.letGo * 1000, x: 0, y: -106, element: "ice" } } : {}), ...(back ? { back: { until: 0 } } : {}) },
    over: (c) => {
      wave(c, boss, t, AT.frozen - 0.05, 0.6, 420, "#bff3ff");
      trail(c, TRAP_YOU, t, angle, 1.9);
      // Where they all meet, and the player just is not any more.
      splash(c, TRAP, "ice", t, 8.72, 120, 40);
      wave(c, TRAP, t, 8.7, 0.5, 170, "#e9faff");
      wave(c, boss, t, AT.rewind, 0.7, 420, "#ffffff", true);
      for (const at of HOME) splash(c, boss, "fire", t, at, 60, 14);
    },
  });
  edges(ctx, w, h, tense > 0.02 ? "90, 6, 16" : undefined, 0.75);
  flash(ctx, w, h, 0.5 * fadeAfter(t, AT.frozen, 0.28) + 0.35 * fadeAfter(t, 8.72, 0.2));
  rewinding(ctx, w, h, t, AT.rewind, AT.him);
}

// "And now you're fighting him. And his past self."

const HIM_BOSS: Path = [[11.62, 0, -84], [12.2, 6, -52], [12.7, 4, -60], [13.2, 0, -84], [13.65, 84, -84], [14.3, 92, -66], [15.1, 80, -76]];
const ECHO: Path = [[13.2, 0, -84], [13.65, -84, -84], [14.4, -92, -64], [15.1, -80, -80]];
const HIM_YOU: Path = [[11.62, 0, 78], [12.15, 4, 64], [12.42, 74, 92], [12.8, 56, 98], [13.3, 0, 104], [13.9, 6, 92], [14.22, -2, 128], [14.6, 26, 104], [15.1, -8, 108]];
const fanMark = (id: number, from: number, at: number, place: Point, a: number, look: string): Mark => ({ id, shape: "fan", x: place.x, y: place.y, r: 150, a, half: 0.8, from: from * 1000, at: at * 1000, look }) as Mark;
const HIM_MARKS = [
  fanMark(1, 11.7, 12.38, onPath(HIM_BOSS, 12.38), DOWN, "swing"),
  fanMark(2, 13.62, 14.2, onPath(ECHO, 14.2), angleTo(onPath(ECHO, 14.2), { x: 0, y: 92 }), "echo"),
  fanMark(3, 13.72, 14.3, onPath(HIM_BOSS, 14.3), angleTo(onPath(HIM_BOSS, 14.3), { x: 0, y: 92 }), "swing"),
];
const HIM_BULLETS = [
  ...[12.55, 12.68, 12.81, 12.94].map((at) => { const from = onPath(HIM_YOU, at); return arrow(from, angleTo(from, onPath(HIM_BOSS, at + 0.2)), at, at + 0.2); }),
  ...volley({ x: 92, y: -66 }, 2.1, 4, 0.2, 14.5, 260), ...volley({ x: -92, y: -64 }, 1.04, 4, 0.2, 14.6, 260),
];

function pastSelf(ctx: Ctx, w: number, h: number, t: number): void {
  const [boss, echo, you] = [onPath(HIM_BOSS, t), onPath(ECHO, t), onPath(HIM_YOU, t)];
  const two = ramp(t, AT.pastSelf, AT.pastSelf + 0.4);
  const angle = two > 0.5 ? angleTo(you, t < 14.4 ? echo : boss) : angleTo(you, boss);
  const split = fadeAfter(t, AT.pastSelf, 0.8);
  drawStage(ctx, w, h, {
    t,
    camera: [0, mix(4, 6, two), mix(4.1 + 0.3 * ramp(t, 11.62, 12.4), 3.2, two) + 0.15 * ramp(t, 13.8, 15)],
    shake: 0.8 * fadeAfter(t, 12.4, 0.35) + 0.8 * fadeAfter(t, 14.2, 0.45),
    boss: { ...boss, faces: angleTo(boss, you), form: "pendulum" },
    echo: t >= AT.pastSelf ? { ...echo, faces: angleTo(echo, you) } : null,
    you: { ...you, angle, look: FIRE, shots: drawn(HIM_BULLETS) },
    marks: HIM_MARKS,
    shots: inTheAir(HIM_BULLETS, [[0, 1]], t),
    hour: { form: "pendulum", part: 1 },
    floor: (c, under) => {
      under({ form: "pendulum", part: 1 });
      if (t < AT.pastSelf) return;
      // His past stands in a light of its own.
      glow(c, echo.x, echo.y, 120, "#58b8ff", 0.55 + 0.4 * split);
      wave(c, echo, t, AT.pastSelf + 0.05, 0.7, 200, "#9fdcff");
    },
    over: (c) => {
      trail(c, HIM_YOU, t, angle, 1.9);
      for (const b of HIM_BULLETS) if (b.until) splash(c, boss, "fire", t, b.until, 46, 12);
    },
  });
  edges(ctx, w, h);
  flash(ctx, w, h, 0.45 * fadeAfter(t, AT.pastSelf, 0.25), "150, 210, 255");
}

// "At midnight, half the arena falls into darkness, and time slows down to a crawl. He slips between night and day..."

/** The direction of the hand that splits the floor: the dark is on its left. */
const handAt = (t: number) => (t < AT.slips ? mix(-0.42, 0.1, clamp01((t - 15) / 5.4)) : 0.1 + (t - AT.slips) * 0.14);
const isDark = (at: Point, t: number) => at.x * -Math.sin(handAt(t)) + at.y * Math.cos(handAt(t)) < 0;
const NIGHT_BOSS: Path = [
  [15.05, 0, -112], [16.4, -14, -108], [17.6, 16, -112], [18.8, -10, -116], [20.42, 0, -112],
  [20.75, 0, -112], [21.1, -104, 34], [21.5, -96, 40], [21.85, 96, -84], [22.25, 88, -92], [22.6, 92, 44], [23, 84, 40], [23.35, -92, -70], [23.75, -84, -80], [24.05, 10, -112], [24.6, 0, -112],
];
const NIGHT_YOU: Path = [[15.05, 0, 122], [16, 20, 116], [17, -16, 122], [18.2, 0, 112], [19.4, 14, 116], [20.42, 0, 120], [21, 36, 128], [21.7, -20, 132], [22.4, -34, 126], [23.2, 10, 134], [23.9, 30, 128], [24.6, 0, 126]];
const NIGHT_ARROWS: Bullet[] = [
  ...Array.from({ length: 21 }, (_, i) => {
    const at = 17.45 + i * 0.13;
    const from = onPath(NIGHT_YOU, at);
    return arrow(from, angleTo(from, { x: (random(i + 11) - 0.5) * 74, y: -112 }), at, undefined, 250);
  }),
  // They fly to where he just was.
  ...Array.from({ length: 24 }, (_, i) => {
    const at = 20.7 + i * 0.15;
    const from = onPath(NIGHT_YOU, at);
    return arrow(from, angleTo(from, onPath(NIGHT_BOSS, at - 0.12)) + (random(i) - 0.5) * 0.12, at, undefined, 330);
  }),
];
const MISSES: readonly (readonly [at: number, x: number, y: number])[] = [[21.2, -20, -90], [21.95, -96, 74], [22.7, 84, -60], [23.45, 100, 76], [24, -100, -50]];
const FIRST_STROKE = 20.7;
const strokes = (t: number) => (t < FIRST_STROKE ? 0 : Math.min(12, 1 + Math.floor(((t - FIRST_STROKE) / (AT.twelfth - FIRST_STROKE)) * 11)));

function sky(ctx: Ctx, t: number, alpha: number): void {
  // Over everybody in the dark half: the night, with stars.
  ctx.save();
  ctx.rotate(handAt(t));
  ctx.beginPath();
  ctx.rect(-600, -600, 1200, 600);
  ctx.clip();
  ctx.fillStyle = `rgba(3, 8, 34, ${0.34 * alpha})`;
  ctx.fillRect(-600, -600, 1200, 600);
  for (let i = 0; i < 70; i++) {
    const light = 0.35 + 0.65 * Math.abs(Math.sin(t * (0.8 + random(i)) + i));
    ctx.fillStyle = `rgba(214, 230, 255, ${light * alpha * 0.9})`;
    ctx.beginPath();
    ctx.arc((random(i + 5) - 0.5) * 620, -random(i + 31) * 330, 0.7 + random(i + 77) * 1.3, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
  // And the day in the other.
  ctx.save();
  ctx.rotate(handAt(t));
  ctx.fillStyle = `rgba(255, 214, 130, ${0.13 * alpha})`;
  ctx.fillRect(-600, 0, 1200, 600);
  ctx.restore();
}

function midnight(ctx: Ctx, w: number, h: number, t: number): void {
  const [boss, you] = [onPath(NIGHT_BOSS, t), onPath(NIGHT_YOU, t)];
  const falls = ramp(t, AT.darkness, 17.5);
  const slow = ramp(t, 18.1, 18.8) * (1 - ramp(t, 20.05, 20.42));
  const slips = t >= AT.slips;
  const bell = slips ? { strokes: strokes(t), of: 12, at: AT.twelfth * 1000 } : undefined;
  const night = { part: 2, midnight: { angle: handAt(t) }, ...(bell ? { bell } : {}) };
  drawStage(ctx, w, h, {
    t,
    camera: [0, mix(4, 16, slow), mix(2.85, 4.5, slow) + (slips ? 0.1 : 0)],
    shake: (slips ? 0.28 * fadeAfter(t, FIRST_STROKE + (Math.max(1, strokes(t)) - 1) * ((AT.twelfth - FIRST_STROKE) / 11), 0.15) : 0) + fadeAfter(t, AT.twelfth, 0.3) + 0.4 * fadeAfter(t, AT.darkness, 0.4),
    boss: { ...boss, faces: angleTo(boss, you), form: "splinters" },
    you: { ...you, angle: angleTo(you, boss), look: FIRE, shots: drawn(NIGHT_ARROWS) },
    shots: inTheDark(NIGHT_ARROWS, isDark, t),
    hour: night,
    floor: (c, under) => {
      if (falls >= 1) return under(night);
      under({ part: 2 });
      // The hand sweeps over the floor, and takes the light with it.
      c.save();
      c.beginPath();
      c.moveTo(0, 0);
      c.arc(0, 0, 700, handAt(t) - Math.PI, handAt(t) - Math.PI + Math.PI * falls + 0.0001);
      c.closePath();
      c.clip();
      if (falls > 0) under(night);
      c.restore();
      const sweep = t < AT.darkness ? handAt(t) - Math.PI : handAt(t) - Math.PI + Math.PI * falls;
      c.save();
      c.rotate(sweep);
      c.beginPath();
      for (const [x, y] of [[0, -5], [168, -5], [168, -13], [192, 0], [168, 13], [168, 5], [0, 5]]) c.lineTo(x, y);
      c.closePath();
      c.fillStyle = "#ffe08a";
      c.fill();
      c.lineWidth = 2.4;
      c.strokeStyle = "#1f2f3c";
      c.stroke();
      c.restore();
    },
    over: (c) => {
      // He is a shadow of himself for a moment, wherever he goes.
      for (let i = 1; i < 6 && slips; i++) {
        const then = onPath(NIGHT_BOSS, t - i * 0.045);
        if (Math.hypot(then.x - boss.x, then.y - boss.y) > 14) glow(c, then.x, then.y, 62 - i * 6, isDark(then, t) ? "#4f7dff" : "#ffe9a8", 0.55 - i * 0.08);
      }
      if (falls >= 1) sky(c, t, ramp(t, 17.5, 18));
      for (const [at, x, y] of MISSES) {
        if (t < at || t > at + 0.7) continue;
        c.save();
        c.globalAlpha = clamp01((at + 0.7 - t) / 0.25);
        bigText(c, "MISS", x, y - (t - at) * 14, 25, "#ffffff", 1.4 - 0.4 * pop(t, at, 16));
        c.restore();
      }
    },
  });
  edges(ctx, w, h);
  flash(ctx, w, h, 0.9 * ramp(t, AT.twelfth - 0.05, AT.beat));
}

// "But you beat him and take his ring."

const LAST_BOSS: Point = { x: 0, y: -70 };
const LAST_YOU: Path = [[24.6, 0, 122], [25.5, 0, 118], [25.95, 0, 112], [26.45, 0, 4], [27, 0, 2]];
const LAST_PACE: Pace = [[24, 0], [25, 1.25]];
const LAST: Bullet[] = Array.from({ length: 40 }, (_, i) => {
  const from = along(LAST_BOSS, (i / 40) * Math.PI * 2 * 3 + random(i) * 0.3, 92 + random(i + 8) * 92);
  const a = angleTo(from, LAST_BOSS);
  const far = Math.hypot(from.x - LAST_BOSS.x, from.y - LAST_BOSS.y) - 34;
  return { from, a, speed: ARROW * 0.7, at: 0, reach: 600, mine: true, element: "fire", until: 25 + far / (ARROW * 0.7 * 1.25) };
});
const COGS = ["#d9a63a", "#b9862e", "#e3f3fc", "#6f8ba0", "#a5e4ff"];

/** The pieces of his clockwork. */
function falling(ctx: Ctx, t: number): void {
  const v = (t - AT.broken) / 1.5;
  if (v <= 0) return;
  const out = 1 - (1 - clamp01(v)) ** 3;
  ctx.save();
  ctx.globalAlpha = 1 - ramp(v, 0.75, 1.1);
  for (let i = 0; i < 34; i++) {
    const at = along(LAST_BOSS, random(i) * Math.PI * 2, (40 + random(i + 60) * 190) * out);
    const r = 5 + random(i + 90) * 13;
    ctx.save();
    ctx.translate(at.x, at.y);
    ctx.rotate(random(i) * 6 + out * 9 * (random(i + 4) - 0.5));
    ctx.fillStyle = COGS[i % COGS.length];
    ctx.strokeStyle = "#3c2a0c";
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    if (i % 2) {
      for (let k = 0; k < 16; k++) ctx.lineTo(Math.cos((k / 16) * Math.PI * 2) * r * (k % 4 < 2 ? 1 : 0.74), Math.sin((k / 16) * Math.PI * 2) * r * (k % 4 < 2 ? 1 : 0.74));
    } else for (const [x, y] of [[-1, -0.4], [0.7, -0.8], [1, 0.5], [-0.3, 0.9]]) ctx.lineTo(x * r * 0.8, y * r * 0.8);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }
  ctx.restore();
}

function beaten(ctx: Ctx, w: number, h: number, t: number, ring: (ctx: Ctx, at: Point, size: number, t: number) => void): void {
  const you = onPath(LAST_YOU, t);
  const alive = t < AT.broken;
  const hits = LAST.filter((b) => b.until! <= t).length;
  const last = Math.max(0, ...LAST.map((b) => b.until!).filter((at) => at <= t));
  const close = ramp(t, AT.ring - 0.1, 26.5);
  const boss: Boss | null = alive ? { x: LAST_BOSS.x + (hits ? Math.sin(t * 80) * 3 : 0), y: LAST_BOSS.y, faces: DOWN, form: "splinters" } : null;
  const stage: Stage = {
    t,
    camera: [0, mix(0, -42, close), mix(2.95, 4.7, close)],
    shake: (hits && alive ? 0.45 : 0) + 1.1 * fadeAfter(t, AT.broken, 0.5),
    boss,
    you: { ...you, angle: UP, look: FIRE },
    shots: inTheAir(LAST, LAST_PACE, t),
    hour: { part: 0, ...(t < 25 ? { stop: { from: 0, until: 25000, x: LAST_BOSS.x, y: LAST_BOSS.y, element: "ice" } } : {}), ...(hits && alive ? { volley: { hits, at: last * 1000 } } : {}) },
    floor: (c, under) => {
      under(stage.hour!);
      falling(c, t);
    },
    over: (c) => {
      for (const b of LAST) if (random(b.until!) < 0.16) splash(c, along(LAST_BOSS, b.a + Math.PI, 30), "fire", t, b.until!, 42, 10);
      wave(c, LAST_BOSS, t, AT.broken, 0.8, 420, "#ffe08a");
      wave(c, LAST_BOSS, t, AT.broken + 0.12, 0.8, 420, "#bff3ff");
      if (t < AT.broken) return;
      const taken = ramp(t, 26.5, 26.75);
      const drop = pop(t, AT.broken + 0.2, 10);
      ring(c, { x: 0, y: mix(LAST_BOSS.y, LAST_BOSS.y - 16, taken) }, 46 * drop * (1 + 0.35 * taken), t);
    },
  };
  drawStage(ctx, w, h, stage);
  edges(ctx, w, h);
  flash(ctx, w, h, 0.9 * fadeAfter(t, AT.beat, 0.25) * (t < 25 ? 1 : 0) + 0.85 * fadeAfter(t, AT.broken, 0.35), "255, 246, 220");
}

// "Think you can beat him?"

function waiting(ctx: Ctx, w: number, h: number, t: number): void {
  const push = ramp(t, AT.think, AT.end + 0.3);
  drawStage(ctx, w, h, {
    t, camera: [0, -4, mix(5.4, 6.8, push)], shake: 0.1,
    boss: { x: 0, y: -14, faces: DOWN + Math.sin(t * 1.4) * 0.12, form: "pendulum" },
    hour: { part: 0, form: "pendulum" },
    floor: (c, under) => {
      under({ part: 0, form: "pendulum" });
      glow(c, 0, -14, 130, "#8ff0ff", 0.5);
    },
  });
  edges(ctx, w, h, "0, 4, 12", 0.95);
  flash(ctx, w, h, fadeAfter(t, AT.think, 0.2));
}

/** Behind the end card of the other ending: he stands among everything that hangs in the air. */
const BEHIND: HourShot[] = inTheAir(Array.from({ length: 60 }, (_, i) => {
  const from = along({ x: 0, y: 0 }, i * 2.4, 90 + random(i) * 190);
  return { from, a: angleTo(from, { x: 0, y: 200 }), speed: 0, at: 0, reach: 1, element: "ice" as const };
}), [[0, 0]], 1);
export function drawBehind(ctx: Ctx, w: number, h: number, ms: number): void {
  const t = ms / 1000;
  drawStage(ctx, w, h, {
    t, camera: [0, -36, 3 + t * 0.05],
    boss: { x: 0, y: 66, faces: DOWN + Math.sin(t) * 0.15, form: "pendulum" },
    shots: BEHIND.map((s) => ({ ...s, y: s.y + Math.sin(t + s.id) * 1.5 })),
    hour: { part: 0, form: "pendulum" },
  });
  ctx.fillStyle = "rgba(3, 12, 26, 0.5)";
  ctx.fillRect(0, 0, w, h);
  edges(ctx, w, h, "0, 4, 12", 0.95);
}

export const fightScenes = (close: boolean, ring: Parameters<typeof beaten>[4]) => (ctx: Ctx, w: number, h: number, ms: number): void => {
  const t = ms / 1000;
  if (t < AT.freeze) hook(ctx, w, h, t, close);
  else if (t < AT.him) trap(ctx, w, h, t);
  else if (t < AT.midnight) pastSelf(ctx, w, h, t);
  else if (t < AT.beat) midnight(ctx, w, h, t);
  else if (t < AT.bend) beaten(ctx, w, h, t, ring);
  else if (t >= AT.think && t < AT.end) waiting(ctx, w, h, t);
};
export { flown, edges, flash, wave };
