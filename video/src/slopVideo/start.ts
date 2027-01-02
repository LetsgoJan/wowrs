import { DRAWINGS } from "../../../packages/client/src/scenery/drawings";
import { Pen } from "../../../packages/client/src/scenery/pen";
import { clamp01, mix, pop, ramp, random, type Ctx } from "../shorts/draw";
import { bump, circled, editor, fill, MONO, panel, scene, slogan, stamp, tag, words, type Scene } from "./look";
import { cover, picture, RUBBISH } from "./pictures";
import { ANTON, big, desk, MARKER, TOWN_WAYS, walk } from "./props";
import { line, said } from "./times";

/** The hook, the bad reputation and the way here. */

/** One half of the ship of the wreck, or with `whole` the whole ship: a pen that does not leave the other half out. */
function ship(ctx: Ctx, type: "wreckBow" | "wreckStern", x: number, y: number, turn: number, scale: number, whole = false): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(turn);
  ctx.scale(scale, scale);
  const pen = new Pen(ctx, turn, scale);
  if (whole) Object.assign(pen, { within: (_edge: unknown, draw: () => void) => draw() });
  DRAWINGS[type].draw(pen, 0);
  ctx.restore();
}
/** Where the old wreck broke, in its picture. */
const BREAK = { x: 0.47, y: 0.5 };

/** The rubbish of the internet, and among it one house of our own: what is left when the rest falls away. */
const COLUMNS = 5;
const ROWS = 4;
const LAST_TILE = 12;
const TILES = [...RUBBISH.slice(0, LAST_TILE), "roof-2.jpg", ...RUBBISH.slice(LAST_TILE, COLUMNS * ROWS - 1)];

/** Sand to put something on. */
function sand(ctx: Ctx, w: number, h: number): void {
  fill(ctx, w, h, "#e2cb92");
  for (let i = 0; i < 900; i++) {
    ctx.fillStyle = random(i) < 0.5 ? "rgba(140, 104, 52, 0.25)" : "rgba(255, 248, 220, 0.5)";
    ctx.fillRect(random(i + 0.3) * w, random(i + 0.6) * h, 4, 4);
  }
}
/** The edge where a half of the old wreck broke: of every row of pixels the last one that is ship. */
const edges = new Map<string, readonly (readonly [number, number])[]>();
function edgeOf(name: string, side: 1 | -1): readonly (readonly [number, number])[] {
  const known = edges.get(name);
  if (known) return known;
  const image = picture(name);
  const canvas = Object.assign(document.createElement("canvas"), { width: image.width, height: image.height });
  const ctx = canvas.getContext("2d", { willReadFrequently: true })!;
  ctx.drawImage(image, 0, 0);
  const { data } = ctx.getImageData(0, 0, image.width, image.height);
  const edge: [number, number][] = [];
  for (let y = 0; y < image.height; y += 5) {
    for (let i = 0; i < image.width; i++) {
      const x = side > 0 ? image.width - 1 - i : i;
      if (data[(y * image.width + x) * 4 + 3] < 235) continue;
      edge.push([x - image.width / 2, y - image.height / 2]);
      break;
    }
  }
  edges.set(name, edge);
  return edge;
}
/** The two old halves, `gap` pixels from each other (less than 0: into each other), with red light along their edges. */
function oldHalves(ctx: Ctx, w: number, h: number, t: number, gap: number, light: number): void {
  for (const [name, side] of [["half-stern.png", 1], ["half-bow.png", -1]] as const) {
    const edge = edgeOf(name, side);
    const tip = Math.max(...edge.map(([x]) => x * side));
    ctx.save();
    ctx.translate(w / 2 - side * (tip + gap / 2), h / 2 - 20);
    ctx.drawImage(picture(name), -650, -650);
    ctx.globalAlpha *= light * (0.75 + 0.25 * Math.sin(t * 14));
    ctx.strokeStyle = "#ff2f3c";
    ctx.shadowColor = "#ff2f3c";
    ctx.shadowBlur = 34;
    ctx.lineWidth = 11;
    ctx.lineJoin = ctx.lineCap = "round";
    ctx.beginPath();
    for (const [x, y] of edge) ctx.lineTo(x, y);
    ctx.stroke();
    ctx.restore();
  }
}

function tiles(ctx: Ctx, w: number, h: number, t: number): void {
  const [begin, falls] = [line("rep1").from, line("rep2").from + 1.4];
  const [tw, th] = [w / COLUMNS, h / ROWS];
  const grow = ramp(t, falls + 0.9, falls + 2.1);
  TILES.forEach((name, i) => {
    const at = begin + 0.3 + 5.2 * (1 - (1 - i / TILES.length) ** 1.7);
    const shown = pop(t, at, 14);
    if (shown <= 0) return;
    const keep = i === LAST_TILE;
    const fall = keep ? 0 : Math.max(0, t - falls - random(i) * 0.5) ** 2 * 1600;
    if (fall > h * 1.3) return;
    const [x, y] = [(i % COLUMNS) * tw, Math.floor(i / COLUMNS) * th + fall];
    ctx.save();
    if (keep) {
      ctx.translate(mix(x, 0, grow), mix(y, 0, grow));
      ctx.scale(mix(1, COLUMNS, grow), mix(1, ROWS, grow));
    } else {
      ctx.translate(x + tw / 2, y + th / 2);
      ctx.rotate((fall / h) * (random(i + 9) - 0.5));
      ctx.scale(shown, shown);
      ctx.translate(-tw / 2, -th / 2);
    }
    ctx.beginPath();
    ctx.rect(keep ? 0 : 5, keep ? 0 : 5, tw - (keep ? 0 : 10), th - (keep ? 0 : 10));
    ctx.clip();
    ctx.imageSmoothingEnabled = picture(name).width > 700;
    cover(ctx, tw, th, name);
    stamp(ctx, t, at + 0.25, tw / 2, th / 2, 52, -0.2 + random(i) * 0.4, 1 - grow);
    ctx.restore();
  });
}


export const START: Scene[] = [
  scene("hook1", (ctx, w, h, t) => {
    const broke = said("hook1", "look at") + 0.15;
    if (t < broke) {
      const near = ramp(t, said("hook1", "I mean") - 0.3, broke + 0.1);
      cover(ctx, w, h, "p-wreck-old.jpg", 1.08 + 0.012 * t + near * 1.1, mix(0.5, BREAK.x, near), mix(0.5, BREAK.y, near));
      return tag(ctx, "Version 1 of the new wrecks · Dec 27");
    }
    // Do the halves fit? They do not.
    sand(ctx, w, h);
    const hits = broke + 0.75;
    bump(ctx, t, hits, 18);
    oldHalves(ctx, w, h, t, mix(330, -70, ramp(t, broke + 0.2, hits) ** 2), ramp(t, broke, broke + 0.25));
    ctx.save();
    ctx.translate(w / 2, 150);
    ctx.rotate(-0.04);
    words(ctx, "these do NOT fit", 0, 0, 105 * pop(t, hits + 0.05), "#d3212d", { align: "center", font: `"${MARKER}"`, weight: 400 });
    ctx.restore();
  }),
  scene("hook2", (ctx, w, h, t) => {
    sand(ctx, w, h);
    const builds = ramp(t, line("hook2").from + 0.9, said("hook2", "and then"));
    const breaks = said("hook2", "break it") - 0.1;
    bump(ctx, t, breaks, 30);
    if (t < breaks) {
      ctx.beginPath();
      ctx.rect(0, 0, mix(w * 0.1, w, builds), h);
      ctx.clip();
      ship(ctx, "wreckBow", w / 2 + 58 * 5, h / 2, 0, 5, true);
    } else {
      const apart = 1 - (1 - clamp01((t - breaks) / 1.1)) ** 3;
      ship(ctx, "wreckStern", w / 2 - (58 + 26 * apart) * 5, h / 2 - 50 * apart, -0.1 * apart, 5);
      ship(ctx, "wreckBow", w / 2 + (58 + 26 * apart) * 5, h / 2 + 70 * apart, 0.2 * apart, 5);
    }
  }),
  scene("hook3", (ctx, w, h, t) => {
    const v = ramp(t, line("hook3").from + 0.1, line("hook3").from + 1.7);
    cover(ctx, w, h, "p-wreck-old.jpg", 1.05);
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 0, w * v, h);
    ctx.clip();
    cover(ctx, w, h, "p-wreck.jpg", 1.05);
    ctx.restore();
    if (v < 1) fill(ctx, w * v + 5, h, "rgba(255, 255, 255, 0)"), (ctx.fillStyle = "#fff"), ctx.fillRect(w * v - 5, 0, 10, h);
    tag(ctx, v > 0.5 ? "The same day, 2.5 hours later" : "Version 1 of the new wrecks · Dec 27");
  }),
  scene("hook4", (ctx, w, h, t) => {
    const from = line("hook4").from;
    cover(ctx, w, h, "p-wreck-old.jpg", 1.05);
    fill(ctx, w, h, INK_SHADE, ramp(t, from, from + 0.4));
    slogan(ctx, t, w, [
      { text: "IT'S ONLY", at: said("hook4", "it's"), y: h * 0.25, size: 120 },
      { text: "IF YOU STOP", at: said("hook4", "if you"), y: h * 0.76, size: 170, color: "#ffe08a" },
    ]);
    stamp(ctx, t, said("hook4", "AI slop"), w / 2, h * 0.5, 210, -0.05);
  }),
  scene("rep1", (ctx, w, h, t) => {
    fill(ctx, w, h);
    tiles(ctx, w, h, t);
  }),
  scene("rep3", (ctx, w, h, t) => {
    const wrong = said("rep3", "work out");
    const steps = [said("rep3", "improve it"), said("rep3", "again,"), said("rep3", "again, until")];
    const now = steps.filter((at) => t >= at).length;
    const end = said("rep3", "actually good") - 0.3;
    const flash = Math.max(0, ...[...steps, end].map((at) => (t >= at ? 1 - (t - at) / 0.3 : 0)));
    if (t >= end) cover(ctx, w, h, "town-now.jpg", 1.05 + 0.02 * (t - end));
    else cover(ctx, w, h, `roof-${2 + now}.jpg`, 1.02);
    fill(ctx, w, h, "#ffffff", flash * 0.7);
    tag(ctx, t >= end ? "Now" : ["Dec 12 · 13:10", "Dec 12 · 14:11", "Dec 12 · 14:23", "Now"][now]);
    circled(ctx, t, wrong, w * 0.3, h * 0.55, 470, 400, steps[0]);
  }),
  scene("way1", (ctx, w, h, t) => {
    const { from, to } = line("way1");
    desk(ctx, w, h, t, { mugs: 8 * ramp(t, from + 0.3, from + 2.4) + 0.01, typing: 0.8 });
    const near = said("way1", "eight");
    ctx.font = `400 90px "${ANTON}"`;
    words(ctx, "8 YEARS", 270, 880, 110 * pop(t, near), "#ffe08a", { font: `"${ANTON}"`, weight: 400, align: "center" });
    fill(ctx, w, h, "#14161d", ramp(t, to - 0.1, to + 0.4));
  }),
  scene("way2", (ctx, w, h, t) => {
    fill(ctx, w, h);
    const from = line("way2").from;
    const grows = ramp(t, said("way2", "then it got"), said("way2", "whole class"));
    const [ew, eh] = [1250 + 400 * grows, 340 + 560 * grows];
    editor(ctx, {
      x: (w - ew) / 2, y: (h - eh) / 2 - 30, w: ew, h: eh, lines: 6 + Math.round(19 * grows), title: grows > 0.5 ? "world.ts" : "damage.ts",
      checked: Math.floor(6 * clamp01((t - said("way2", "checked") + 1) / 2)) * (t > from ? 1 : 0),
    });
  }),
  scene("way3", (ctx, w, h, t) => {
    fill(ctx, w, h);
    const good = t > said("way3", "it could actually");
    editor(ctx, { x: 135, y: 60, w: 1650, h: 900, lines: 25, checked: good ? 25 : 0, wrong: good ? "good" : "red", title: "world.ts" });
    if (!good) circled(ctx, t, said("way3", "pointed"), 620, 312, 520, 52);
  }),
  scene("way4", (ctx, w, h, t) => {
    const away = ramp(t, said("way4", "barely") - 0.9, said("way4", "barely") + 0.3);
    const s = t - line("way4").from;
    cover(ctx, w, h, "town-now.jpg");
    for (const [i, way] of TOWN_WAYS.entries()) walk(ctx, way, 150 + i * 90 + s * 105, 1.7, ["#4caf50", "#e53935", "#1e62d8"][i]);
    fill(ctx, w, h, "#14161d", 1 - away);
    ctx.save();
    ctx.translate(mix(0, w * 0.5, away), mix(0, h * 0.98, away));
    ctx.scale(mix(1, 0.04, away), mix(1, 0.04, away));
    for (let i = 0; i < 9; i++) editor(ctx, { x: 20 + (i % 3) * 632, y: 15 + Math.floor(i / 3) * 355, w: 616, h: 340, lines: 4000, checked: 0, scroll: i * 30 + s * (16 + i * 4), title: ["world", "attacks", "quests", "bank", "music", "bosses", "map", "pets", "chat"][i] + ".ts" });
    ctx.restore();
  }),
  scene("way5", (ctx, w, h, t) => {
    // AI says three times that it is fixed, and it is not. Then the programmer has had enough.
    const from = line("way5").from;
    const dive = said("way5", "dive in") - 0.35;
    const good = said("way5", "fix it") + 0.15;
    const tries = [from + 1.5, said("way5", "maybe") + 0.7, said("way5", "a problem") + 0.5];
    const angry = ramp(t, tries[1], dive) * (t > good ? 1 - ramp(t, good, good + 0.4) : 1);
    fill(ctx, w, h);
    const own = ramp(t, dive, dive + 0.5);
    if (own < 1) {
      ctx.save();
      ctx.translate(-w * own, 0);
      editor(ctx, { x: 50, y: 60, w: 1040, h: 560, lines: 13, checked: 0, wrong: "red", title: "damage.ts" });
      const failed = tries.filter((at) => t > at + 0.55).length;
      panel(ctx, 50, 650, 1040, 250, "#0d0f15", "#3b4258");
      words(ctx, "> npm test", 85, 700, 34, "#aeb8d4", { font: MONO });
      for (let i = 0; i <= failed && t > from + 0.5; i++) words(ctx, `✗ 1 test failed${i ? " ".repeat(i) + "(again)" : ""}`, 85, 746 + i * 40, 32, "#ff6a6a", { font: MONO, weight: 700 });
      panel(ctx, 1130, 60, 740, 840, "#262b3a", "#4a5270", 24);
      words(ctx, "AI", 1175, 115, 46, "#9fd0ff", { weight: 800 });
      tries.forEach((at, i) => {
        const v = pop(t, at, 15);
        if (v <= 0) return;
        ctx.save();
        ctx.translate(1175, 230 + i * 205);
        ctx.scale(v, v);
        panel(ctx, 0, -60, 650, 120, "#35507a", "#6f9fdc", 28);
        words(ctx, ["Fixed it!", "Sorry! NOW it's fixed!", "100% fixed this time!"][i], 32, 2, 46, "#ffffff", { weight: 700 });
        ctx.restore();
      });
      ctx.restore();
    }
    if (own > 0) {
      ctx.save();
      ctx.translate(w * (1 - own), 0);
      desk(ctx, w, h, t, { mugs: 8, typing: t > good ? 0 : 1.7, angry, screen: (c, sw, sh) => {
        c.fillStyle = t > good ? "#1d5b35" : "#6b1f2a";
        c.fillRect(0, 0, sw, sh);
        words(c, t > good ? "✓" : "✗", sw / 2, sh / 2 + 2, 62, t > good ? "#7dffa8" : "#ff8a8a", { align: "center", weight: 900 });
      } });
      if (angry > 0.3) big(ctx, "#@%!", w * 0.5 + 330 + Math.sin(t * 50) * 7, h * 0.87, 120 * angry, "#ff5a4a");
      ctx.restore();
    }
  }),
];
const INK_SHADE = "rgba(14, 16, 24, 0.82)";
