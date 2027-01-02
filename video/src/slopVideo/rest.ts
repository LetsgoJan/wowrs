import { drawNpc } from "../../../packages/client/src/npcSprites";
import { drawMoving, drawStill } from "../../../packages/client/src/titleScene";
import { drawDuel } from "../combatShort/duel";
import { drawFight } from "../hourShort/fight";
import { drawArena } from "../shorts/arena";
import { bigText, clamp01, glow, mix, pop, ramp, random, type Ctx } from "../shorts/draw";
import { drawFighter, drawHealth, drawLoss, drawShots, onPath, shotAt, shotThatHits, splash, type Path, type Shot } from "../shorts/fighters";
import { MESSAGES } from "./history";
import { bump, editor, faded, fill, INK, MONO, panel, scene, slogan, stamp, tag, words, type Draw, type Scene } from "./look";
import { cover, picture, PLACES, RUBBISH } from "./pictures";
import { big, doodle, DOODLE_COUNT, MARKER, PLACE_WAYS, walk, walker } from "./props";
import { shipApart } from "./ship";
import { line, said } from "./times";

/** Is it fun, the art, the jobs and the end. */

/** Moments of the duel of the short about the combat styles that show a good fight. */
const FIGHT = 19.4;
const fight = (ctx: Ctx, w: number, h: number, seconds: number) => {
  drawDuel(ctx, w, h, (FIGHT + (seconds % 7.8)) * 1000);
};

/** The tutorial boss against a player. Too hard: both dodge, and the player loses while trying. Too easy: both stand still, and the player wins. */
function bossSide(ctx: Ctx, t: number, x: number, hard: boolean, from: number): void {
  const s = (at: number) => from + at;
  const you: Path = hard ? [[s(-1), 0, 44], [s(0), -34, 46], [s(0.55), 30, 40], [s(1.05), -32, 50], [s(1.6), 26, 42], [s(2.1), -6, 48], [s(2.7), 10, 46]] : [[from, 0, 46]];
  const boss: Path = hard ? [[s(-1), 0, -46], [s(0), 24, -46], [s(0.6), -28, -50], [s(1.2), 26, -44], [s(1.8), -20, -50], [s(2.5), 8, -46], [s(3.2), -6, -46]] : [[from, 0, -46]];
  const hurt = hard ? [0.95, 1.75, 2.55].map(s) : [0.8, 1.6, 2.4].map(s);
  const hits = hard ? [0.8, 2].map(s) : [0.5, 1, 1.5, 2, 2.5].map(s);
  const his: Shot[] = hurt.map((at) => shotThatHits("magic", "fire", boss, you, at));
  const mine: Shot[] = hits.map((at) => shotThatHits("ranged", "nature", you, boss, at));
  if (hard) {
    // Aimed at where the other just was.
    for (const at of [0.1, 0.75, 1.5]) his.push(shotAt("magic", "fire", boss, onPath(you, s(at - 0.25)), s(at), 190));
    for (const at of [0.35, 1.3, 1.7]) mine.push(shotAt("ranged", "nature", you, onPath(boss, s(at - 0.35)), s(at), 190));
  }
  const gone = (list: readonly number[], part: number, at = t) => 1 - list.filter((when) => at >= when).length * part;
  const [health, his_health] = hard ? [gone(hurt, 1 / 3), gone(hits, 0.16)] : [gone(hurt, 0.09), gone(hits, 0.2)];
  const [youLost, bossLost] = [health < 0.01, his_health < 0.01];
  ctx.save();
  ctx.beginPath();
  ctx.rect(x, 0, 955, 1080);
  ctx.clip();
  ctx.translate(x + 478, 500);
  ctx.scale(4.9, 4.9);
  drawArena(ctx, t * 1000);
  const [me, him] = [onPath(you, t), onPath(boss, t)];
  const angle = Math.atan2(him.y - me.y, him.x - me.x);
  if (!bossLost) {
    drawNpc(ctx, "Wizard", him.x, him.y, angle + Math.PI, 13);
    drawHealth(ctx, him, his_health, gone(hits, hard ? 0.16 : 0.2, t - 0.25));
  }
  if (!youLost) {
    drawFighter(ctx, me, angle, { element: "nature", style: "ranged" }, t, { shots: mine, swings: [], hurtAt: hurt });
    drawHealth(ctx, me, health, gone(hurt, hard ? 1 / 3 : 0.09, t - 0.25));
  }
  drawShots(ctx, [...his, ...mine], t);
  for (const at of hurt) drawLoss(ctx, onPath(you, at), hard ? 84 : 9, t, at);
  for (const at of hits) drawLoss(ctx, onPath(boss, at), hard ? 21 : 125, t, at);
  if (youLost) splash(ctx, me, "nature", t, hurt[hurt.length - 1], 60, 26);
  if (bossLost) splash(ctx, him, "fire", t, hits[hits.length - 1], 60, 26);
  ctx.restore();
  const end = (hard ? hurt : hits).at(-1)!;
  bigText(ctx, hard ? "TOO HARD" : "TOO EASY", x + 478, 75, 80, hard ? "#ff5a4a" : "#8ed46a", pop(t, from));
  bigText(ctx, hard ? "player left the game" : "never had to dodge", x + 478, 880, 56, "#ffffff", pop(t, end + 0.2));
}

/** A fight that is lost by one hit: not strong enough, but almost. */
function soClose(ctx: Ctx, w: number, h: number, t: number, from: number): void {
  const [mine, his] = [[from + 0.3, from + 0.8], from + 1.3];
  ctx.save();
  ctx.translate(w / 2, h / 2 - 30);
  const near = 5.2 + 1.2 * ramp(t, from, his + 0.6);
  ctx.scale(near, near);
  drawArena(ctx, t * 1000);
  const [you, boss] = [{ x: 0, y: 44 }, { x: 0, y: -34 }];
  const [yours, theirs]: [Path, Path] = [[[from, you.x, you.y]], [[from, boss.x, boss.y]]];
  const shots = mine.map((at) => shotThatHits("ranged", "ice", yours, theirs, at));
  const breath = shotThatHits("magic", "fire", theirs, yours, his);
  drawNpc(ctx, "Dragon", boss.x, boss.y, Math.PI / 2, 25);
  const left = [0.09, 0.05, 0.02][mine.filter((at) => t >= at).length];
  ctx.fillStyle = "#d32f2f";
  ctx.fillRect(-45, -76, 90, 7);
  ctx.fillStyle = "#43a047";
  ctx.fillRect(-45, -76, 90 * left, 7);
  ctx.strokeStyle = "#000";
  ctx.strokeRect(-45, -76, 90, 7);
  if (t < his) {
    drawFighter(ctx, you, -Math.PI / 2, { element: "ice", style: "ranged" }, t, { shots, swings: [], hurtAt: [] });
    drawHealth(ctx, you, 0.12, 0.12);
  } else splash(ctx, you, "ice", t, his, 70, 30);
  drawShots(ctx, [...shots, breath], t);
  for (const at of mine) drawLoss(ctx, boss, 38, t, at);
  ctx.restore();
  fill(ctx, w, h, "#4a0606", 0.45 * ramp(t, his, his + 0.3));
  bigText(ctx, "SO CLOSE!", w / 2, h * 0.74, 130, "#ff5a4a", pop(t, his + 0.12));
}
/** The same player against the same creature, that hits harder every time. */
function stronger(ctx: Ctx, w: number, h: number, t: number, from: number, to: number): void {
  const every = (to - from - 0.35) / 5;
  const hits = [12, 48, 190, 760, 3200].map((amount, i) => ({ amount, at: from + 0.25 + i * every }));
  const n = hits.filter((hit) => t >= hit.at).length;
  const last = hits[Math.max(0, n - 1)];
  bump(ctx, t, last.at, 5 + n * 9);
  ctx.save();
  ctx.translate(w / 2, h / 2);
  ctx.scale(6.2, 6.2);
  drawArena(ctx, t * 1000);
  const [you, yeti] = [{ x: -22, y: 8 }, { x: 24, y: 0 }];
  const gone = n === 5;
  if (!gone) drawNpc(ctx, "Yeti", yeti.x + 5 * Math.max(0, 1 - (t - last.at) / 0.2) * (n > 0 ? 1 : 0), yeti.y, Math.PI, 19);
  glow(ctx, you.x, you.y, 16 + n * 9, "#ffb347", 0.14 * n);
  const size = 1 + n * 0.1;
  ctx.save();
  ctx.translate(you.x, you.y);
  ctx.scale(size, size);
  drawFighter(ctx, { x: 0, y: 0 }, -0.15, { element: "fire", style: "melee" }, t, { shots: [], swings: hits.map(({ at }) => ({ at: at - 0.1, element: "fire" as const, range: 38 })), hurtAt: [] });
  ctx.restore();
  hits.forEach(({ at }, i) => splash(ctx, yeti, "fire", t, at, 20 + i * 18, 8 + i * 8));
  ctx.restore();
  if (n > 0) bigText(ctx, `-${last.amount.toLocaleString("en-US")}`, w * 0.66, h * 0.3, 90 + n * 34, ["#ffffff", "#ffe9b0", "#ffd24a", "#ff9a3c", "#ff5a4a"][n - 1], pop(t, last.at, 14));
}

/** Somebody asks AI to make it fun. */
function makeItFun(ctx: Ctx, w: number, h: number, t: number, from: number, asks: number, done: number): void {
  fill(ctx, w, h);
  const text = "make the game fun";
  panel(ctx, 260, 110, 1400, 760, "#1b2030", "#4a5270", 34);
  words(ctx, "AI", 320, 180, 46, "#9fd0ff", { weight: 800 });
  const typed = text.slice(0, Math.floor(clamp01((t - from - 0.3) / (asks - from - 0.4)) * text.length));
  if (t >= asks) {
    panel(ctx, 1020, 250, 580, 120, "#3d4a72", "#6f7fb0", 30);
    words(ctx, text, 1310, 312, 52, "#ffffff", { align: "center", weight: 700 });
  }
  if (t >= asks + 0.3 && t < done) words(ctx, "●  ●  ●".slice(0, 1 + 3 * (Math.floor(t * 5) % 3)), 330, 480, 44, "#9fd0ff");
  const v = pop(t, done, 14);
  if (v > 0) {
    ctx.save();
    ctx.translate(320, 510);
    ctx.scale(v, v);
    panel(ctx, 0, -80, 960, 210, "#35507a", "#6f9fdc", 30);
    words(ctx, "Done! ✓", 40, -20, 56, "#ffffff", { weight: 800 });
    words(ctx, "I increased the fun by 10%.", 40, 62, 56, "#ffffff", { weight: 700 });
    ctx.restore();
  }
  panel(ctx, 320, 740, 1280, 90, "#0f121b", "#4a5270", 24);
  words(ctx, t < asks ? typed + (Math.floor(t * 3) % 2 ? "|" : "") : "", 355, 786, 46, "#ffffff");
}
/** The other idea: somebody who hits the same crab for the four thousandth time. */
export const boredOfIt: Draw = (ctx, w, h, t) => {
  ctx.save();
  ctx.translate(w / 2, h / 2);
  ctx.scale(6.4, 6.4);
  drawArena(ctx, t * 1000);
  const hits = Array.from({ length: 12 }, (_, i) => 0.5 + i * 0.9);
  const [you, crab] = [{ x: -20, y: 10 }, { x: 22, y: 4 }];
  drawNpc(ctx, "Crab", crab.x, crab.y, Math.PI, 14);
  drawFighter(ctx, you, -0.1, { element: "nature", style: "melee" }, t, { shots: [], swings: hits.map((at) => ({ at: at - 0.1, element: "nature" as const, range: 36 })), hurtAt: [] });
  for (const at of hits) drawLoss(ctx, crab, 1, t, at);
  ctx.restore();
  ["z", "z", "Z"].forEach((z, i) => words(ctx, z, w / 2 - 235 - i * 60, h * 0.4 - i * 66 - 12 * Math.sin(t * 2 + i), 64 + i * 30, "#ffffff", { weight: 800 }));
  const n = 4212 + hits.filter((at) => t >= at).length;
  panel(ctx, w / 2 - 400, 60, 800, 110, "rgba(15, 17, 24, 0.88)", "#e8c467", 20);
  words(ctx, `Crabs: ${n.toLocaleString("en-US")} / 10,000`, w / 2, 118, 60, "#ffe9b0", { align: "center", weight: 800 });
};

/** Commits roll by, and then it turns out who wrote them. */
function commits(ctx: Ctx, w: number, h: number, t: number): void {
  fill(ctx, w, h, "#10131b");
  const { from } = line("jobs1");
  const own = said("jobs1", "maybe my own") - 0.2;
  const roll = (t - from) * 2.2;
  words(ctx, "Commit", 110, 62, 40, "#7c88a8", { font: MONO });
  words(ctx, "Written by", 1500, 62, 40, "#7c88a8", { font: MONO });
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, 100, w, 860);
  ctx.clip();
  for (let i = Math.floor(roll); i < roll + 14; i++) {
    const y = 140 + (i - roll) * 68;
    const text = MESSAGES[(i * 3) % MESSAGES.length];
    ctx.fillStyle = i % 2 ? "#151a26" : "#1a2030";
    ctx.fillRect(80, y - 32, 1760, 64);
    words(ctx, text.length > 62 ? `${text.slice(0, 61)}…` : text, 110, y, 34, "#dfe4f2", { font: MONO, weight: 500 });
    const flip = clamp01((t - own - ((y - 100) / 860) * 0.9) / 0.25);
    ctx.save();
    ctx.translate(1500, y);
    ctx.scale(1, Math.abs(1 - flip * 2));
    words(ctx, flip < 0.5 ? "Jan" : "AI", 0, 0, 42, flip < 0.5 ? "#8ed46a" : "#ff6a6a", { font: MONO, weight: 800 });
    ctx.restore();
  }
  ctx.restore();
}

/** One drawing by hand, slowly, next to pictures of AI that fill a wall at once; and what those were made of. */
function drawnByHand(ctx: Ctx, w: number, h: number, t: number): void {
  fill(ctx, w, h, "#20242f");
  const { from } = line("jobs2");
  const [fast, trained, people, stay] = [said("jobs2", "so fast"), said("jobs3", "trained on"), said("jobs3", "I don't have"), said("jobs3", "AI is here")];
  const [columns, rows, size] = [10, 8, 120];
  const count = columns * rows;
  const wall = { x: 690, y: 30 };
  const shown = count * (0.1 * ramp(t, from + 1.5, fast) + 0.9 * clamp01((t - fast) / 1.6) ** 1.5);
  const grow = ramp(t, stay, stay + 1.3);
  for (let i = 0; i < shown; i++) {
    const spot = (i * 37) % count;
    const [x, y] = [wall.x + (spot % columns) * size, wall.y + Math.floor(spot / columns) * size];
    // In the order of a wave, every picture turns over: on its back is the drawing of somebody.
    const turned = clamp01((t - trained - (x - wall.x) / 1400 - random(spot) * 0.3) / 0.4) * (1 - clamp01((t - people - 0.6 - random(spot + 5)) / 0.4));
    const pops = clamp01((shown - i) / 2);
    ctx.save();
    ctx.translate(x + size / 2, y + size / 2);
    ctx.scale(Math.abs(1 - turned * 2) * pops, pops);
    if (turned < 0.5) {
      const image = picture(RUBBISH[spot % RUBBISH.length]);
      const side = Math.min(image.width, image.height);
      ctx.drawImage(image, (image.width - side) / 2, (image.height - side) / 2, side, side, -size / 2 + 3, -size / 2 + 3, size - 6, size - 6);
    } else {
      ctx.fillStyle = "#f4ecd8";
      ctx.fillRect(-size / 2 + 3, -size / 2 + 3, size - 6, size - 6);
      doodle(ctx, spot % DOODLE_COUNT, -size / 2 + 10, -size / 2 + 10, size - 20);
    }
    ctx.restore();
  }
  // The sheet of paper, with the hand that goes on.
  const done = clamp01((t - from) / (stay - from + 1));
  ctx.save();
  ctx.translate(350, 490);
  ctx.rotate(-0.03);
  ctx.scale(1 - 0.25 * grow, 1 - 0.25 * grow);
  ctx.shadowColor = "rgba(0, 0, 0, 0.5)";
  ctx.shadowBlur = 40;
  ctx.fillStyle = "#f4ecd8";
  ctx.fillRect(-270, -360, 540, 720);
  ctx.shadowBlur = 0;
  doodle(ctx, 0, -230, -260, 460, done);
  const [hx, hy] = [-20 + Math.sin(t * 2.3) * 110 + Math.sin(t * 7) * 14, 30 + Math.cos(t * 1.7) * 120 + Math.cos(t * 9) * 10];
  ctx.lineCap = "round";
  for (const [width, color] of [[20, "#5b3b12"], [14, "#e0a93a"]] as const) {
    ctx.lineWidth = width;
    ctx.strokeStyle = color;
    ctx.beginPath();
    ctx.moveTo(hx + 8, hy + 8);
    ctx.lineTo(hx + 110, hy + 130);
    ctx.stroke();
  }
  ctx.lineWidth = 110;
  ctx.strokeStyle = "#3f9a5a";
  ctx.beginPath();
  ctx.moveTo(hx + 190, hy + 210);
  ctx.lineTo(hx + 420, hy + 560);
  ctx.stroke();
  ctx.fillStyle = "#f1c27d";
  ctx.strokeStyle = "#8a6231";
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.ellipse(hx + 125, hy + 130, 66, 54, 0.8, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  for (let i = 0; i < 3; i++) {
    ctx.beginPath();
    ctx.ellipse(hx + 72 + i * 18, hy + 92 - i * 13, 36, 15, 0.85 + i * 0.12, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }
  ctx.restore();
}

/** The first day of the game, as it was drawn then: balls on a white field, and goblins that are balls too (98df764, d982c7c). */
function dayOne(ctx: Ctx, w: number, h: number, t: number): void {
  const s = t % 5;
  fill(ctx, w, h, "#ffffff");
  ctx.strokeStyle = "#ececec";
  ctx.lineWidth = 2;
  const z = 3.4;
  const you = { x: Math.min(s, 2) * 90, y: Math.sin(s * 1.4) * 14 };
  for (let x = -((you.x * z) % 170); x < w; x += 170) ctx.strokeRect(x, -5, 170, h + 10);
  for (let y = -170 - ((you.y * z) % 170); y < h; y += 170) ctx.strokeRect(-5, y, w + 10, 170);
  ctx.save();
  ctx.translate(w / 2, h / 2 - 20);
  ctx.scale(z, z);
  ctx.translate(-you.x, -you.y);
  const ball = (x: number, y: number, name: string, color: string, edge: string, health: number) => {
    ctx.beginPath();
    ctx.arc(x, y, 10, 0, Math.PI * 2);
    ctx.fillStyle = color;
    ctx.fill();
    ctx.lineWidth = 3;
    ctx.strokeStyle = edge;
    ctx.stroke();
    words(ctx, name, x, y - 24, 17, "#000000", { align: "center", weight: 400 });
    ctx.fillStyle = "#d32f2f";
    ctx.fillRect(x - 20, y + 16, 40, 5);
    ctx.fillStyle = "#43a047";
    ctx.fillRect(x - 20, y + 16, 40 * health, 5);
  };
  const fights = s > 2;
  const shaking = fights ? Math.sin(t * 50) * 0.8 : 0;
  const goblins = [[214, 4], [110, -60], [300, 82], [330, -70], [-60, 70], [20, -80], [165, 95], [420, 20]];
  goblins.forEach(([x, y], i) => {
    const health = i === 0 ? 1 - clamp01((s - 2) / 1.5) : 1;
    if (health > 0) ball(x + (i === 0 ? shaking : 0), y, "Goblin", "#43a047", "#888888", health);
  });
  ball(you.x - shaking, you.y, "Jan", "#8d5524", "#000000", fights ? 0.72 : 1);
  ctx.restore();
}
/** Diep.io itself. These are pictures of its players until there is a piece of film. */
function diep(ctx: Ctx, w: number, h: number, t: number, from: number): void {
  fill(ctx, w, h, "#cdcdcd");
  ctx.strokeStyle = "#c2c2c2";
  ctx.lineWidth = 2;
  for (let x = 0; x < w; x += 44) ctx.strokeRect(x, -5, 44, h + 10);
  for (let y = 0; y < h; y += 44) ctx.strokeRect(-5, y, w + 10, 44);
  for (const [i, [name, x, y, high]] of ([["diep-03.png", 420, 300, 430], ["diep-22.png", 1330, 480, 820], ["diep-01.png", 420, 740, 400]] as const).entries()) {
    const image = picture(name);
    const wide = (image.width / image.height) * high;
    const v = pop(t, from + i * 0.12, 15);
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(v, v);
    ctx.fillStyle = "#555555";
    ctx.fillRect(-wide / 2 - 8, -high / 2 - 8, wide + 16, high + 16);
    // Without the top of the last one: somebody has a rude name there.
    const off = name === "diep-22.png" ? 0.3 : 0;
    ctx.drawImage(image, 0, image.height * off, image.width * (1 - off), image.height * (1 - off), -wide / 2, -high / 2, wide, high);
    ctx.restore();
  }
}

function places(ctx: Ctx, w: number, h: number, t: number): void {
  const { from, to } = line("end3");
  const every = (to - from) / (PLACES.length + 2);
  const n = Math.floor((t - from) / every);
  const s = t - from - n * every;
  if (n % 4 === 3) return fight(ctx, w, h, 1.4 + n + s);
  const place = PLACES[Math.min(PLACES.length - 1, n - Math.floor(n / 4))];
  cover(ctx, w, h, `p-${place}.jpg`);
  PLACE_WAYS[place].forEach((way, i) => walk(ctx, way, 130 + i * 60 + s * 190, 2.4, ["#4caf50", "#e53935"][i]));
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
    const from = line("fun1").from;
    const fun = said("fun1", "actually fun");
    const asks = mix(from, fun, 0.5);
    makeItFun(ctx, w, h, t, from, asks, fun - 0.9);
  }),
  scene("fun2", (ctx, w, h, t) => {
    const [from, need, feel, number] = [line("fun2").from, said("fun2", "What makes you wanna get"), said("fun2", "And when you"), said("fun2", "trust me")];
    // The Stopped Hour, from the short about it: him and his past self.
    if (t < need) {
      // That was for a phone: here it is seen from further away.
      ctx.save();
      ctx.scale(0.68, 0.68);
      drawFight(ctx, w / 0.68, h / 0.68, (12.3 + t - from) * 1000);
      return ctx.restore();
    }
    if (t < feel) return soClose(ctx, w, h, t, need);
    if (t < number) return stronger(ctx, w, h, t, feel, number);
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
    if (t >= easy) return;
    ctx.fillStyle = "rgba(10, 12, 18, 0.75)";
    ctx.fillRect(960, 0, 960, h);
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
    const [game, hobby] = [said("art1", "I'm sure this"), said("art1", "but this is")];
    if (t >= game) {
      cover(ctx, w, h, "p-windmill.jpg", 1.02 + 0.012 * (t - game));
      // What an artist would have made of it, and then it is gone.
      faded(ctx, 0.9 * ramp(t, game + 0.5, game + 1.4) * (1 - ramp(t, hobby, hobby + 0.5)), () => {
        const g = ctx.createLinearGradient(0, 0, w, h);
        g.addColorStop(0, "rgba(255, 206, 110, 0.6)");
        g.addColorStop(0.5, "rgba(255, 150, 110, 0.22)");
        g.addColorStop(1, "rgba(110, 60, 190, 0.5)");
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, w, h);
      });
      return big(ctx, "HOBBY PROJECT", w / 2, 190, 150, "#ffe08a", pop(t, said("art1", "hobby")));
    }
    // What he can make, and what he cannot.
    fill(ctx, w, h, "#2b2f3a");
    const { from } = line("art1");
    const not = said("art1", "not an artist");
    editor(ctx, { x: 60, y: 150, w: 920, h: 640, lines: Math.floor((t - from) * 9) + 3, checked: Math.floor((t - from) * 8), title: "game.ts" });
    ctx.save();
    ctx.translate(1440, 470);
    ctx.rotate(0.05);
    ctx.fillStyle = "#f8f4e8";
    ctx.fillRect(-340, -330, 680, 660);
    doodle(ctx, 4, -260, -270, 520, ramp(t, from + 0.5, not + 0.5), "#3b3b46");
    words(ctx, "a horse", 0, 265, 70 * pop(t, not + 0.3), "#3b6fb5", { align: "center", font: `"${MARKER}"`, weight: 400 });
    ctx.restore();
    big(ctx, "PROGRAMMER", 520, 885, 100, "#8ed46a", pop(t, said("art1", "programmer")));
    big(ctx, "NOT AN ARTIST", 1440, 885, 100, "#ff5a4a", pop(t, not));
  }),
  scene("art2", (ctx, w, h, t) => {
    const [basic, other, day] = [said("art2", "I was just gonna"), said("art2", "looking like"), said("art2", "on day one")];
    if (t < basic) {
      fight(ctx, w, h, 4.6 + t - line("art2").from);
      big(ctx, "FUN ✓", 480, 850, 130, "#8ed46a", pop(t, said("art2", "fun")));
      return big(ctx, "PRETTY ✗", 1420, 850, 130, "#ff5a4a", pop(t, said("art2", "not pretty")));
    }
    if (t >= other && t < day) return diep(ctx, w, h, t, other);
    dayOne(ctx, w, h, t < day ? t - basic + 0.4 : t - day + 1.5);
    tag(ctx, "Prymoris on day one · Nov 19");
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
    fill(ctx, w, h, "#123f66");
    const v = ramp(t, code + 0.5, code + 1.7) * (1 - ramp(t, line("art3").to - 1, line("art3").to - 0.2));
    shipApart(ctx, w / 2, h / 2 - 60, mix(5, 4.1, v), v);
    big(ctx, "JUST SIMPLE SHAPES", w / 2, 75, 90, "#ffffff", v);
    big(ctx, "NO GENERATED IMAGES", w / 2, 890, 95, "#ffe08a", pop(t, said("art3", "no generated")));
  }),
  scene("art4", (ctx, w, h, t) => cover(ctx, w, h, "p-statues.jpg", 1.05 + 0.015 * (t - line("art4").from))),
  scene("jobs1", commits),
  scene("jobs2", drawnByHand),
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
    big(ctx, "ACTUALLY GOOD", 1440, 520, 88, "#8ed46a", pop(t, good));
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
    words(ctx, "at version 1", 0, 0, 100 * pop(t, at), "#ff6a6a", { align: "center", font: `"${MARKER}"`, weight: 400 });
    ctx.restore();
  }),
  scene("end3", places),
  scene("end4", ending),
];
