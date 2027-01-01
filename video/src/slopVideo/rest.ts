import { drawNpc } from "../../../packages/client/src/npcSprites";
import { drawMoving, drawStill } from "../../../packages/client/src/titleScene";
import { HAND_RADIUS, HEAD_RADIUS, SHOULDER_HALF_DEPTH, SHOULDER_HALF_WIDTH, SKIN_COLOR } from "../../../packages/client/src/figure";
import { drawDuel } from "../combatShort/duel";
import { drawArena } from "../shorts/arena";
import { bigText, clamp01, glow, mix, pop, ramp, type Ctx } from "../shorts/draw";
import { drawFighter, drawHealth, drawLoss, shotThatHits, type Path } from "../shorts/fighters";
import { bump, faded, fill, INK, MONO, panel, scene, slogan, stamp, tag, words, type Scene } from "./look";
import { cover, PLACES } from "./pictures";
import { walker } from "./start";
import { line, said } from "./times";

/** Is it fun, the art, the jobs and the end. */

/** Moments of the duel of the short about the combat styles that show a good fight. */
const FIGHT = 19.4;
const fight = (ctx: Ctx, w: number, h: number, seconds: number) => {
  drawDuel(ctx, w, h, (FIGHT + (seconds % 7.8)) * 1000);
};

/** The tutorial boss against a player: on the left too hard, on the right too easy. */
function bossSide(ctx: Ctx, t: number, x: number, hard: boolean, from: number): void {
  ctx.save();
  ctx.beginPath();
  ctx.rect(x, 0, 955, 1080);
  ctx.clip();
  ctx.translate(x + 478, 480);
  ctx.scale(5.2, 5.2);
  drawArena(ctx, t * 1000);
  const [boss, you] = [{ x: 0, y: -48 }, { x: 0, y: 52 }];
  const still: Path = [[0, you.x, you.y]];
  const top: Path = [[0, boss.x, boss.y]];
  const every = hard ? 0.5 : 0.8;
  const count = hard ? 3 : 4;
  const hits = Array.from({ length: count }, (_, i) => from + 0.9 + i * every);
  const health = 1 - hits.filter((at) => t >= at).length / count;
  const target = hard ? you : boss;
  const shots = hits.map((at) => (hard ? shotThatHits("magic", "fire", top, still, at) : shotThatHits("ranged", "nature", still, top, at)));
  const lost = health <= 0;
  if (hard || !lost) drawNpc(ctx, "Wizard", boss.x, boss.y, Math.PI / 2, 15);
  if (!hard || !lost) drawFighter(ctx, you, -Math.PI / 2, { element: "nature", style: "ranged" }, t, { shots: hard ? [] : shots, swings: [], hurtAt: hard ? hits : [] });
  for (const shot of shots) {
    if (t < shot.at || t >= shot.until) continue;
    const v = (t - shot.at) / (shot.until - shot.at);
    const at = { x: mix(shot.from.x, shot.to.x, v), y: mix(shot.from.y, shot.to.y, v) };
    glow(ctx, at.x, at.y, 14, hard ? "#ff6a3c" : "#7be07f", 0.9);
    ctx.beginPath();
    ctx.arc(at.x, at.y, 4, 0, Math.PI * 2);
    ctx.fillStyle = "#ffffff";
    ctx.fill();
  }
  if (!lost) drawHealth(ctx, target, health, health);
  for (const at of hits) drawLoss(ctx, target, hard ? 84 : 125, t, at);
  ctx.restore();
  const end = hits[hits.length - 1];
  bigText(ctx, hard ? "TOO HARD" : "TOO EASY", x + 478, 130, 92, hard ? "#ff5a4a" : "#8ed46a", pop(t, from));
  bigText(ctx, hard ? "player left the game" : "learned nothing", x + 478, 780, 62, "#ffffff", pop(t, end + 0.2));
}

const WORKERS = ["Smith", "Cook", "Brewer", "Miner", "Woodcutter", "Fisher"];
function lights(ctx: Ctx, w: number, h: number, t: number): void {
  cover(ctx, w, h, "square-now.jpg", 1.05);
  fill(ctx, w, h, "#05070f", 0.86);
  const off = said("jobs3", "isn't fair");
  const last = said("jobs3", "AI is here");
  WORKERS.forEach((name, i) => {
    const [x, y] = [270 + i * 276, 430 + (i % 2) * 130];
    const on = 1 - ramp(t, off + i * 0.75, off + i * 0.75 + 0.35);
    glow(ctx, x, y, 210, "#ffb347", 0.6 * on);
    faded(ctx, 0.16 + 0.84 * on, () => drawNpc(ctx, name, x, y, Math.PI / 2, 62));
  });
  const stays = ramp(t, last - 0.6, last + 0.3);
  glow(ctx, w / 2, h / 2 - 20, 330, "#9fd0ff", 0.75 * stays);
  faded(ctx, stays, () => words(ctx, "AI", w / 2, h / 2 - 15, 130, "#ffffff", { align: "center", weight: 900 }));
}

/** A player that comes apart into the shapes it is made of. */
function apart(ctx: Ctx, x: number, y: number, size: number, v: number): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(size, size);
  ctx.lineWidth = 0.8;
  ctx.strokeStyle = "#000";
  const shape = (dx: number, dy: number, rx: number, ry: number, color: string) => {
    ctx.beginPath();
    ctx.ellipse(dx, dy, rx, ry, 0, 0, Math.PI * 2);
    ctx.fillStyle = color;
    ctx.fill();
    ctx.stroke();
  };
  shape(0, 9 * v, SHOULDER_HALF_WIDTH, SHOULDER_HALF_DEPTH, "#4caf50");
  for (const s of [-1, 1]) shape(s * (6 + 14 * v), -5 - 3 * v, HAND_RADIUS, HAND_RADIUS, SKIN_COLOR);
  shape(0, -13 * v, HEAD_RADIUS, HEAD_RADIUS, SKIN_COLOR);
  ctx.restore();
}

/** The very first game: a white field with a ball (dc72e25). */
function dayOne(ctx: Ctx, w: number, h: number, t: number): void {
  const s = t - said("art2", "day one");
  fill(ctx, w, h, "#ffffff");
  ctx.strokeStyle = "#ececec";
  ctx.lineWidth = 2;
  const move = s * 150;
  for (let x = -(move % 200); x < w; x += 200) ctx.strokeRect(x, -5, 200, h + 10);
  for (let y = 0; y < h; y += 200) ctx.strokeRect(-5, y, w + 10, 200);
  ctx.beginPath();
  ctx.arc(w / 2, h / 2, 46, 0, Math.PI * 2);
  ctx.fillStyle = "#8d5524";
  ctx.fill();
  ctx.lineWidth = 9;
  ctx.strokeStyle = "#000";
  ctx.stroke();
  words(ctx, "Jan", w / 2, h / 2 - 90, 48, "#111", { align: "center", weight: 500 });
  ctx.fillStyle = "#43a047";
  ctx.fillRect(w / 2 - 92, h / 2 + 66, 184, 20);
}

function places(ctx: Ctx, w: number, h: number, t: number): void {
  const { from, to } = line("end3");
  const every = (to - from) / (PLACES.length + 2);
  const n = Math.floor((t - from) / every);
  const s = t - from - n * every;
  if (n % 4 === 3) return fight(ctx, w, h, 1.4 + n + s);
  const place = PLACES[Math.min(PLACES.length - 1, n - Math.floor(n / 4))];
  cover(ctx, w, h, `p-${place}.jpg`, 1.05 + 0.08 * s);
  for (let i = 0; i < 2; i++) walker(ctx, w * (0.4 + 0.14 * i) + s * 70, h * (0.52 + 0.1 * i), 3, 0, ["#4caf50", "#e53935"][i]);
}

function ending(ctx: Ctx, w: number, h: number, t: number): void {
  const from = line("end4").from;
  drawStill(ctx, w, h);
  drawMoving(ctx, w, h, t * 1000);
  fill(ctx, w, h, INK, 0.35);
  words(ctx, "Prymoris", w / 2, 190, 230 * pop(t, from, 14), "#e8c467", { align: "center", font: '"Pirata One"', weight: 400 });
  slogan(ctx, t, w, [
    { text: "FREE", at: said("end4", "free"), y: 390, size: 80 }, { text: "prymoris.fly.dev", at: said("end4", "in your browser"), y: 510, size: 96, color: "#ffe08a" },
  ]);
  const click = said("end4", "guest") + 0.5;
  const shown = pop(t, said("end4", "and you can"));
  const pressed = ramp(t, click - 0.07, click) * (1 - ramp(t, click + 0.1, click + 0.25));
  ctx.save();
  ctx.translate(w / 2, 700);
  ctx.scale(shown * (1 - 0.06 * pressed), shown * (1 - 0.06 * pressed));
  panel(ctx, -330, -75, 660, 150, t > click - 0.3 ? "#7c5130" : "#54341a", "#e8c467", 12);
  words(ctx, "Play as guest", 0, 2, 76, "#ffe08a", { align: "center", font: '"Pirata One"', weight: 400 });
  ctx.restore();
  bigText(ctx, "NO ACCOUNT NEEDED", w / 2, 850, 58, "#ffffff", pop(t, said("end4", "don't even")));
  const way = ramp(t, click - 1, click - 0.2);
  if (way <= 0) return;
  ctx.save();
  ctx.translate(mix(w + 40, w / 2 + 210, way), mix(1060, 715, way));
  ctx.scale(4.5, 4.5);
  ctx.beginPath();
  for (const [x, y] of [[0, 0], [0, 17], [4, 13.2], [6.8, 19.6], [9.6, 18.4], [6.9, 12.2], [12.4, 12.2]]) ctx.lineTo(x, y);
  ctx.closePath();
  ctx.fillStyle = "#ffffff";
  ctx.strokeStyle = "#0b0d16";
  ctx.lineWidth = 1.4;
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

export const REST: Scene[] = [
  scene("fun1", (ctx, w, h, t) => {
    fight(ctx, w, h, t - line("fun1").from);
    bigText(ctx, "IS IT FUN?", w / 2, 150, 130, "#ffe08a", pop(t, said("fun1", "actually fun")));
  }),
  // The boss is a recording under this (see SlopVideo.tsx).
  scene("fun2", (ctx, w, h, t) => {
    const number = said("fun2", "trust me");
    const grows = said("fun2", "stronger?");
    if (t >= grows - 0.3 && t < number) {
      fill(ctx, w, h, INK, 0.5);
      const size = 7 + 9 * ramp(t, grows, number - 0.3);
      glow(ctx, w / 2, h / 2, size * 30, "#ffe08a", 0.5);
      ctx.save();
      ctx.translate(w / 2, h / 2);
      ctx.scale(size, size);
      drawFighter(ctx, { x: 0, y: 0 }, -Math.PI / 2, { element: "fire", style: "melee" }, t, { shots: [], swings: [{ at: number - 0.9, element: "fire", range: 40 }], hurtAt: [] });
      ctx.restore();
    }
    if (t < number) return;
    fill(ctx, w, h);
    const v = clamp01((t - number) / (line("fun2").to - number));
    bigText(ctx, Math.round(10 * 90000 ** v).toLocaleString("en-US"), w / 2, h * 0.37, 210, "#8ed46a");
    walker(ctx, w / 2, h * 0.68, 8, Math.PI / 2);
    ["z", "z", "Z"].forEach((z, i) => words(ctx, z, w / 2 + 95 + i * 48, h * 0.62 - i * 52 - 10 * Math.sin(t * 2 + i), 50 + i * 22, "#aeb8d4", { weight: 800 }));
  }),
  scene("fun3", (ctx, w, h, t) => {
    fill(ctx, w, h);
    const [hard, easy] = [said("fun3", "if he's too hard"), said("fun3", "if he's too easy")];
    bossSide(ctx, t, 0, true, hard);
    bossSide(ctx, t, 965, false, easy);
    if (t < easy) fill(ctx, w, h, "rgba(0, 0, 0, 0)"), (ctx.fillStyle = "rgba(10, 12, 18, 0.75)"), ctx.fillRect(960, 0, 960, h);
  }),
  scene("fun4", (ctx, w, h, t) => {
    fill(ctx, w, h);
    const from = line("fun4").from;
    const s = t - from;
    const feel = said("fun4", "but it can't");
    // Five turns, each smaller, and it never stands still.
    const v = Math.sin(s * 3) * Math.max(0.12, 1 - s / 5.5);
    ctx.save();
    ctx.translate(w / 2, 690);
    ctx.lineWidth = 70;
    for (let i = 0; i < 40; i++) {
      const a = Math.PI + (i / 40) * Math.PI;
      ctx.strokeStyle = `hsl(${120 - Math.abs(i - 19.5) * 6}, 70%, 48%)`;
      ctx.beginPath();
      ctx.arc(0, 0, 430, a, a + Math.PI / 40 + 0.01);
      ctx.stroke();
    }
    ctx.rotate(v * 1.35);
    ctx.fillStyle = "#ffffff";
    ctx.beginPath();
    for (const [x, y] of [[-18, 0], [-5, -400], [5, -400], [18, 0]]) ctx.lineTo(x, y);
    ctx.fill();
    ctx.restore();
    drawNpc(ctx, "Wizard", w / 2, 700, Math.PI / 2, 80);
    words(ctx, "too easy", 400, 760, 60, "#ffb0a0", { align: "center", weight: 800 });
    words(ctx, "too hard", w - 400, 760, 60, "#ffb0a0", { align: "center", weight: 800 });
    bigText(ctx, "BUT WHEN IS IT RIGHT?", w / 2, 130, 90, "#ffe08a", pop(t, feel));
  }),
  scene("art1", (ctx, w, h, t) => {
    fill(ctx, w, h, "#2b2622");
    const { from } = line("art1");
    ctx.strokeStyle = "#8a5a2c";
    ctx.lineWidth = 28;
    for (const x of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(w / 2 + x * 120, 40);
      ctx.lineTo(w / 2 + x * 560, h + 40);
      ctx.stroke();
    }
    panel(ctx, 430, 110, 1060, 640, "#ffffff", "#c9a468", 6);
    ctx.save();
    ctx.beginPath();
    ctx.rect(450, 130, 1020, 600);
    ctx.clip();
    ctx.translate(450, 130);
    const artist = ramp(t, said("art1", "would look"), said("art1", "would look") + 1);
    const never = ramp(t, said("art1", "never"), said("art1", "never") + 0.6);
    cover(ctx, 1020, 600, "p-windmill.jpg", 1.05 + 0.01 * (t - from));
    faded(ctx, artist * (1 - never), () => {
      const g = ctx.createLinearGradient(0, 0, 1020, 600);
      g.addColorStop(0, "rgba(255, 214, 120, 0.55)");
      g.addColorStop(1, "rgba(150, 80, 200, 0.35)");
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, 1020, 600);
    });
    ctx.restore();
    bigText(ctx, "PROGRAMMER", 300, 860, 70, "#8ed46a", pop(t, said("art1", "programmer")));
    bigText(ctx, "NOT AN ARTIST", 1560, 860, 70, "#ff5a4a", pop(t, said("art1", "not an artist")));
    bigText(ctx, "HOBBY PROJECT", w / 2, 430, 110, "#ffe08a", pop(t, said("art1", "hobby")));
  }),
  scene("art2", (ctx, w, h, t) => {
    const day = said("art2", "day one");
    if (t >= day) {
      dayOne(ctx, w, h, t);
      return tag(ctx, "Day one · Nov 19");
    }
    fill(ctx, w, h, "#e6e6e6");
    ctx.strokeStyle = "#d2d2d2";
    ctx.lineWidth = 2;
    for (let x = 0; x < w; x += 60) ctx.strokeRect(x, -5, 60, h + 10);
    for (let y = 0; y < h; y += 60) ctx.strokeRect(-5, y, w + 10, 60);
    const at = line("art2").from + 0.4;
    const shapes = ["#00b2e1", "#f14e54", "#ffe869", "#fc7677", "#768dfc", "#00e16e", "#bf7ff5"];
    shapes.forEach((color, i) => {
      const v = pop(t, at + i * 0.45);
      const [x, y] = [260 + i * 235, 440 + 130 * Math.sin(i * 2.1 + t * 0.8)];
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(t * 0.5 + i);
      ctx.scale(v, v);
      ctx.beginPath();
      if (i % 3 === 0) ctx.arc(0, 0, 76, 0, Math.PI * 2);
      else for (let n = 0; n < (i % 3 === 1 ? 4 : 3); n++) ctx.lineTo(Math.cos((n * Math.PI * 2) / (i % 3 === 1 ? 4 : 3)) * 92, Math.sin((n * Math.PI * 2) / (i % 3 === 1 ? 4 : 3)) * 92);
      ctx.closePath();
      ctx.fillStyle = color;
      ctx.fill();
      ctx.lineWidth = 13;
      ctx.strokeStyle = "#555";
      ctx.stroke();
      ctx.restore();
    });
  }),
  scene("art3", (ctx, w, h, t) => {
    const { from } = line("art3");
    const code = said("art3", "everything");
    const part = (code - from) / 3;
    const n = Math.min(2, Math.floor((t - from) / part));
    if (t < code) {
      cover(ctx, w, h, ["game-2.jpg", "game-3.jpg", "square-now.jpg"][n]);
      if (n === 0) {
        ctx.beginPath();
        ctx.arc(w / 2, h / 2 + 130, 30, 0, Math.PI * 2);
        ctx.fillStyle = "#9e9e9e";
        ctx.fill();
        ctx.lineWidth = 8;
        ctx.strokeStyle = "#000";
        ctx.stroke();
      } else if (n === 1) walker(ctx, w / 2, h / 2 + 130, 3.4, Math.PI / 2, "#7fd4ff");
      else {
        ctx.save();
        ctx.translate(w / 2, h / 2 + 130);
        ctx.scale(3.4, 3.4);
        drawFighter(ctx, { x: 0, y: 0 }, Math.PI / 2, { element: "fire", style: "melee" }, t, { shots: [], swings: [], hurtAt: [] });
        ctx.restore();
      }
      return tag(ctx, ["Nov 21", "Dec 9", "Now"][n]);
    }
    fill(ctx, w, h);
    const v = ramp(t, code + 0.3, code + 1.2) * (1 - ramp(t, line("art3").to - 0.9, line("art3").to - 0.2));
    apart(ctx, 560, 470, 15, v);
    ["ellipse(body)", "circle(hand) × 2", "circle(head)"].forEach((text, i) => faded(ctx, v, () => words(ctx, text, 1000, 340 + i * 110, 62, "#c6e48b", { font: MONO })));
    bigText(ctx, "NO GENERATED IMAGES", w / 2, 860, 80, "#ffe08a", pop(t, said("art3", "no generated")));
  }),
  scene("art4", (ctx, w, h, t) => cover(ctx, w, h, "p-statues.jpg", 1.05 + 0.015 * (t - line("art4").from))),
  scene("jobs1", (ctx, w, h, t) => {
    fill(ctx, w, h);
    const own = said("jobs1", "maybe my own");
    const gone = ramp(t, own, own + 1);
    panel(ctx, 260, 180, 1400, 560, "#1e2230", "#3b4258");
    words(ctx, "commit 76bc6d9", 330, 260, 42, "#e8c467", { font: MONO });
    faded(ctx, 1 - 0.85 * gone, () => words(ctx, "Author:          Jan", 330, 360, 50, "#ffffff", { font: MONO }));
    words(ctx, "The places from straight above, and ships", 330, 470, 42, "#aeb8d4", { font: MONO });
    words(ctx, "that really broke", 330, 530, 42, "#aeb8d4", { font: MONO });
    words(ctx, "Co-Authored-By:  Claude", 330, 650, 50, gone > 0.5 ? "#8ed46a" : "#ffffff", { font: MONO, weight: 800 });
  }),
  scene("jobs2", lights),
  scene("end1", (ctx, _w, h, t) => {
    const { from } = line("end1");
    const good = said("end1", "actually good");
    for (const [i, name] of ["p-wreck-old.jpg", "p-wreck.jpg"].entries()) {
      ctx.save();
      ctx.beginPath();
      ctx.rect(i * 963, 0, 957, h);
      ctx.clip();
      ctx.translate(i * 963 - 200, 0);
      cover(ctx, 1357, h, name, 1.02 + 0.006 * (t - from), 0.5, 0.5);
      ctx.restore();
    }
    stamp(ctx, t, from + 0.6, 480, 520, 120);
    bigText(ctx, "ACTUALLY GOOD", 1440, 520, 88, "#8ed46a", pop(t, good));
  }),
  scene("end2", (ctx, w, h, t) => {
    bump(ctx, t, said("end2", "AI slop") + 0.1);
    fill(ctx, w, h);
    slogan(ctx, t, w, [{ text: "IT'S ONLY", at: said("end2", "it's"), y: 180, size: 110 }, { text: "IF YOU STOP", at: said("end2", "if you"), y: 660, size: 160, color: "#ffe08a" }]);
    stamp(ctx, t, said("end2", "AI slop"), w / 2, 410, 190, -0.05);
    const at = said("end2", "at version");
    ctx.save();
    ctx.translate(w / 2 + 330, 840);
    ctx.rotate(-0.07);
    words(ctx, "at version 1", 0, 0, 100 * pop(t, at), "#ff6a6a", { align: "center", font: '"Segoe Print", cursive' });
    ctx.restore();
  }),
  scene("end3", places),
  scene("end4", ending),
];
