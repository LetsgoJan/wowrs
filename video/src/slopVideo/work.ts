import { BAG_OUTLINE, drawViewIcon } from "../../../packages/client/src/panelIcons";
import { bigText, clamp01, mix, pop, ramp, type Ctx } from "../shorts/draw";
import { MAP_DAYS, MESSAGES } from "./history";
import { fill, INK, MONO, panel, PAPER, scene, slogan, tag, words, type Scene } from "./look";
import { cover, MAP_STEPS, wholeMap } from "./pictures";
import { line, said } from "./times";

/** Faster, but hard work: the calendar, the chat, every version of the map, the bag and the quest that was thrown out. */

function block(ctx: Ctx, text: string, x: number, width: number, color: string, alpha: number): void {
  if (alpha <= 0 || width < 4) return;
  ctx.save();
  ctx.globalAlpha = alpha;
  panel(ctx, x, 0, width, 170, color, "rgba(255, 255, 255, 0.35)");
  ctx.beginPath();
  ctx.rect(x, 0, width, 170);
  ctx.clip();
  words(ctx, text, x + width / 2, 88, 54, "#ffffff", { align: "center", weight: 800 });
  ctx.restore();
}

/** The chat of the game, as in the screenshots. */
const CHAT = [
  { at: said("work3", "A player asked"), time: "17:05", name: "Akra", color: "#4f7dff", rows: ["anyway to turn off the pop ups", "when you get an advancement?"] },
  { at: said("work3", "I said"), time: "17:11", name: "StressLess", color: "#ff4b4b", rows: ["I guess I can add that... but im not", "sure how much people care"] },
  { at: said("work4", "it was in"), time: "17:28", name: "StressLess", color: "#ff4b4b", rows: ["acutally I've already added it to the", "game, its a small change anyways"] },
];
function chat(ctx: Ctx, w: number, h: number, t: number): void {
  cover(ctx, w, h, "square-now.jpg", 1.1);
  fill(ctx, w, h, INK, 0.62);
  panel(ctx, 130, 90, 1180, 820, "rgba(20, 20, 20, 0.88)", "#5b4a2a");
  words(ctx, "Chat", 170, 140, 44, "#ffffff", { weight: 800 });
  CHAT.forEach(({ at, time, name, color, rows }, i) => {
    const v = pop(t, at, 16);
    if (v <= 0) return;
    ctx.save();
    ctx.globalAlpha = clamp01(v);
    const y = 245 + i * 225;
    words(ctx, time, 170, y, 40, "#9a9a9a");
    words(ctx, `${name}:`, 300, y, 46, color, { weight: 800 });
    rows.forEach((row, n) => words(ctx, row, 300, y + 62 + n * 58, 48, "#ffffff"));
    ctx.restore();
  });
  // The clock at the right runs on from the answer to the change.
  const run = ramp(t, line("work4").from - 0.1, said("work4", "it was in"));
  const minutes = (t < said("work3", "I said") ? 5 : 11) + 17 * run;
  ctx.save();
  ctx.translate(1600, 430);
  ctx.beginPath();
  ctx.arc(0, 0, 210, 0, Math.PI * 2);
  ctx.fillStyle = PAPER;
  ctx.fill();
  ctx.lineWidth = 18;
  ctx.strokeStyle = "#e8c467";
  ctx.stroke();
  ctx.lineCap = "round";
  for (let i = 0; i < 12; i++) {
    const a = (i * Math.PI) / 6;
    ctx.lineWidth = 8;
    ctx.strokeStyle = "#3a3226";
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * 168, Math.sin(a) * 168);
    ctx.lineTo(Math.cos(a) * 186, Math.sin(a) * 186);
    ctx.stroke();
  }
  for (const [turn, long, wide] of [[(5 + minutes / 60) / 12, 105, 18], [minutes / 60, 155, 11]]) {
    const a = turn * Math.PI * 2 - Math.PI / 2;
    ctx.lineWidth = wide;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(Math.cos(a) * long, Math.sin(a) * long);
    ctx.stroke();
  }
  ctx.restore();
  words(ctx, `17:${String(Math.floor(minutes)).padStart(2, "0")}`, 1600, 715, 90, "#ffe9b0", { align: "center", weight: 800 });
  bigText(ctx, "17 minutes", 1600, 830, 74, "#8ed46a", pop(t, said("work4", "it was in")));
}

/** Every version of the map, the sketches too, with the commits that went by. */
function lapse(ctx: Ctx, w: number, h: number, t: number): void {
  const [from, to] = [said("work5", "The project"), line("work6").to];
  const v = clamp01((t - from) / (to - from - 0.6));
  const step = MAP_STEPS[Math.min(MAP_STEPS.length - 1, Math.floor(v * MAP_STEPS.length))];
  fill(ctx, w, h);
  wholeMap(ctx, step.file, 30, 30, 1240, 900);
  const day = step.version ? MAP_DAYS[step.version - 1] : "Dec 26";
  tag(ctx, step.version ? `Map ${step.version} of 64 · ${day}` : `Sketch of the big map · ${day}`);
  const commits = Math.round(mix(1, 724, v));
  words(ctx, String(commits), 1590, 130, 150, "#ffe08a", { align: "center", weight: 900 });
  words(ctx, "commits", 1590, 235, 46, "#aeb8d4", { align: "center" });
  ctx.save();
  ctx.beginPath();
  ctx.rect(1290, 290, 610, 640);
  ctx.clip();
  const roll = (t - from) * 5.5;
  for (let i = Math.floor(roll); i < roll + 17; i++) {
    const text = MESSAGES[i % MESSAGES.length];
    words(ctx, text.length > 46 ? `${text.slice(0, 45)}…` : text, 1300, 310 + (i - roll) * 42, 23, i % 2 ? "#8f9bbd" : "#cfd6ea", { font: MONO, weight: 500 });
  }
  ctx.restore();
  const cycles = said("work6", "more than a hundred");
  if (t > cycles) {
    fill(ctx, w, h, INK, 0.55);
    slogan(ctx, t, w, [{ text: "CHECK · IMPROVE", at: cycles - 0.2, y: h * 0.36, size: 120 }, { text: "100+ TIMES", at: cycles, y: h * 0.58, size: 190, color: "#ffe08a" }]);
  }
}

const SACK = new Path2D(`${BAG_OUTLINE}`);
const BACKPACK = new Path2D("M-3 -7V-9Q-3 -11 -1 -11H1Q3 -11 3 -9V-7M-7 -1Q-7 -7 -1 -7H1Q7 -7 7 -1V9Q7 11 5 11H-5Q-7 11 -7 9ZM-3.5 -2.5H3.5M-4 11V4H4V11M-7 2H-10.5V9H-7M7 2H10.5V9H7");
/** The brown bag as it was first. */
function brownBag(ctx: Ctx): void {
  ctx.fillStyle = "#a9743f";
  ctx.strokeStyle = "#1e1a16";
  ctx.lineWidth = 0.08;
  const neck = new Path2D("M-0.4 -0.9L0 -0.72L0.4 -0.9L0.22 -0.42L-0.22 -0.42Z");
  ctx.fill(neck);
  ctx.stroke(neck);
  for (const [x, y, rx, ry, color] of [[0, 0.28, 0.78, 0.64, "#a9743f"], [0, -0.41, 0.3, 0.09, "#5d3a1a"], [0, 0.3, 0.26, 0.26, "#f5c542"]] as const) {
    ctx.beginPath();
    ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
    ctx.fillStyle = color;
    ctx.fill();
    ctx.stroke();
  }
}
const BAGS: readonly { time: string; draw: (ctx: Ctx) => void }[] = [
  { time: "19:12", draw: (ctx) => { ctx.scale(1 / 12, 1 / 12); ctx.stroke(SACK); ctx.beginPath(); ctx.arc(0, 3.4, 2.7, 0, 7); ctx.stroke(); } },
  { time: "19:14", draw: (ctx) => { ctx.scale(1 / 12, 1 / 12); ctx.stroke(BACKPACK); } },
  { time: "19:17", draw: (ctx) => { ctx.scale(1 / 12, 1 / 12); ctx.stroke(SACK); } },
  { time: "19:28", draw: brownBag },
  { time: "19:35", draw: (ctx) => drawViewIcon(ctx, "inventory", 0, 0, 2) },
];

const STEPS = ["A Light in the Window", "Five Doors", "The Thirsty Dead", "Three Thieves", "The Smugglers' Chest", "The Smith", "Nine Stones", "The Truth", "The Bell Rings", "The Choice"];
function questLog(ctx: Ctx, t: number): void {
  panel(ctx, -430, -440, 860, 880, PAPER, "#8a6a35", 10);
  words(ctx, "The Drowned Bell", 0, -375, 62, "#3b2a12", { align: "center", font: '"Pirata One"', weight: 400 });
  const from = line("work8").from;
  const tries = [said("work9", "kept"), said("work9", "improve"), said("work9", "until")];
  STEPS.forEach((step, i) => {
    if (t < from + 0.3 + i * 0.28) return;
    const y = -285 + i * 70;
    words(ctx, `${i + 1}.  ${step}`, -350, y, 40, "#4a3820", { font: "Georgia, serif" });
    // The repairs: lines crossed out, with something else next to them.
    const turn = (i * 7) % 10;
    const at = tries[turn % 3] + (turn / 10) * 0.9;
    if (t < at) return;
    ctx.strokeStyle = "#d3212d";
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.moveTo(-360, y + 4);
    ctx.lineTo(-360 + 560 * ramp(t, at, at + 0.2), y - 4);
    ctx.stroke();
    words(ctx, ["new story", "less jokes", "again?", "harder", "pirates!"][i % 5], 225, y, 34, "#d3212d", { font: '"Segoe Print", cursive' });
  });
}
function quest(ctx: Ctx, w: number, h: number, t: number): void {
  fill(ctx, w, h, "#241b12");
  const out = said("work9", "threw");
  const v = clamp01((t - out) / 0.9);
  const fresh = said("work9", "started from");
  if (t >= fresh) {
    ctx.save();
    ctx.translate(w / 2, h / 2 - 40);
    ctx.scale(pop(t, fresh, 15), pop(t, fresh, 15));
    panel(ctx, -430, -440, 860, 880, PAPER, "#8a6a35", 10);
    words(ctx, "Forty Paces", 0, -375, 62, "#3b2a12", { align: "center", font: '"Pirata One"', weight: 400 });
    words(ctx, "1.", -350, -285, 40, "#4a3820", { font: "Georgia, serif" });
    if (Math.floor(t * 2.5) % 2) words(ctx, "|", -290, -288, 44, "#4a3820");
    ctx.restore();
    return tag(ctx, "A new quest · Dec 16");
  }
  ctx.save();
  // Thrown away: smaller, turning, in a bow off the screen.
  ctx.translate(w / 2 + 900 * v, h / 2 - 40 - 500 * Math.sin(v * Math.PI) * 0.7 + 900 * v ** 3);
  ctx.rotate(v * 7);
  ctx.scale(1 - 0.75 * v, 1 - 0.75 * v);
  questLog(ctx, t);
  ctx.restore();
  const wrong = said("work9", "fundamentally");
  if (t < out) bigText(ctx, "FUNDAMENTALLY WRONG", w / 2, h / 2, 110, "#ff5a4a", pop(t, wrong));
  tag(ctx, "The pirate quest · Dec 13");
}

export const WORK: Scene[] = [
  scene("work1", (ctx, w, h, t) => {
    fill(ctx, w, h);
    const [used, now] = [said("work1", "I used to"), said("work1", "now I make")];
    words(ctx, "Before", 160, 210, 50, "#aeb8d4");
    ctx.save();
    ctx.translate(160, 260);
    block(ctx, "Plan", 0, 300, "#3f6fb5", ramp(t, used, used + 0.3));
    block(ctx, "Build", 315, 1285 * ramp(t, said("work1", "then build"), said("work1", "then build") + 0.9), "#b5683f", 1);
    ctx.restore();
    if (t < now) return;
    words(ctx, "Now", 160, 540, 50, "#ffe9b0");
    ctx.save();
    ctx.translate(160, 590);
    const [build, check] = [said("work1", "let AI"), said("work1", "check if")];
    block(ctx, "Plan", 0, 300, "#3f6fb5", ramp(t, now, now + 0.3));
    block(ctx, "AI", 315, 110 * ramp(t, build, build + 0.2), "#b5683f", 1);
    block(ctx, "Check: is it any good?", 440, 700 * ramp(t, check, check + 0.7), "#3f9a5a", 1);
    ctx.restore();
  }),
  scene("work2", (ctx, w, h, t) => {
    fill(ctx, w, h);
    const [year, month, more] = [said("work2", "would have"), said("work2", "done in a month"), said("work2", "not actually")];
    const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
    MONTHS.forEach((name, i) => {
      const shown = pop(t, year + i * 0.07, 16);
      const keep = i === 11;
      const gone = keep ? 0 : Math.max(0, t - month - i * 0.05);
      if (shown <= 0 || gone > 1.3) return;
      const big = keep ? ramp(t, month + 0.3, month + 1) : 0;
      ctx.save();
      ctx.translate(mix(290 + (i % 6) * 268, w / 2, big), mix(290 + Math.floor(i / 6) * 350, h / 2 - 60, big) + gone ** 2 * 1500);
      ctx.rotate(gone * (i % 2 ? 1.2 : -1.2));
      ctx.scale(shown * (1 + 1.1 * big), shown * (1 + 1.1 * big));
      const extra = keep ? Math.floor(clamp01((t - more) / 1.6) * 6) : 0;
      for (let n = extra; n >= 0; n--) {
        panel(ctx, -110 + n * 9, -140 - n * 9, 220, 280, PAPER, "#b7a57c", 12);
      }
      ctx.fillStyle = "#c0392b";
      ctx.fillRect(-108, -138, 216, 62);
      words(ctx, name, 0, -105, 40, "#ffffff", { align: "center", weight: 800 });
      for (let d = 0; d < 28; d++) {
        ctx.fillStyle = "#9d8f70";
        ctx.fillRect(-88 + (d % 7) * 26, -50 + Math.floor(d / 7) * 42, 17, 26);
      }
      ctx.restore();
    });
  }),
  scene("work3", chat),
  scene("work5", (ctx, w, h, t) => {
    if (t >= said("work5", "The project")) return lapse(ctx, w, h, t);
    cover(ctx, w, h, "town-1.jpg", 1.05);
    fill(ctx, w, h, INK, 0.7);
    slogan(ctx, t, w, [{ text: "A MONTH", at: said("work5", "a month"), y: h * 0.38, size: 170, color: "#ffe08a" }, { text: "OF HARD WORK", at: said("work5", "hard work"), y: h * 0.6, size: 130 }]);
  }),
  scene("work6", lapse),
  scene("work7", (ctx, w, h, t) => {
    fill(ctx, w, h);
    const { from, to } = line("work7");
    BAGS.forEach(({ time, draw }, i) => {
      const v = pop(t, from + 0.5 + (i * (to - from - 0.9)) / 5, 14);
      if (v <= 0) return;
      ctx.save();
      ctx.translate(230 + i * 365, h / 2 - 50);
      ctx.scale(v, v);
      panel(ctx, -160, -200, 320, 320, "#2a2018", "#8a6a35", 24);
      words(ctx, time, 0, 185, 56, "#ffe9b0", { align: "center", weight: 800 });
      ctx.translate(0, -40);
      ctx.scale(112, 112);
      ctx.lineWidth = 1.4;
      ctx.lineJoin = ctx.lineCap = "round";
      ctx.strokeStyle = "#ffffff";
      draw(ctx);
      ctx.restore();
    });
    tag(ctx, "Dec 25");
  }),
  scene("work8", quest),
];
