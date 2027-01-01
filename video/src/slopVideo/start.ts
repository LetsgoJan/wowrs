import { DRAWINGS } from "../../../packages/client/src/scenery/drawings";
import { Pen } from "../../../packages/client/src/scenery/pen";
import { drawFigure, PLAYER_OUTLINE } from "../../../packages/client/src/figure";
import { clamp01, mix, pop, ramp, random, type Ctx } from "../shorts/draw";
import { bump, circled, editor, fill, scene, slogan, stamp, tag, words, type Scene } from "./look";
import { cover, mapName, picture } from "./pictures";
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
/** The ribs of the old wreck, where it broke. */
const BREAK = { x: 0.47, y: 0.5 };

const TILES = [
  "roof-1.jpg", "before-broken-galleon.jpg", mapName(1), "game-2.jpg", "before-driftmoor-square.jpg", "frelyord-01.png", mapName(6), "roof-2.jpg", "town-1.jpg",
  "before-fortress.jpg", mapName(11), "p-wreck-old.jpg", "before-windmill-farm.jpg", mapName(13), "roof-2.jpg", "game-2.jpg",
];
const LAST_TILE = 14;
const COLUMNS = 4;

function tiles(ctx: Ctx, w: number, h: number, t: number): void {
  const [begin, falls] = [line("rep1").from, line("rep2").from + 1.4];
  const [tw, th] = [w / COLUMNS, h / 4];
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
      ctx.scale(mix(1, COLUMNS, grow), mix(1, 4, grow));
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

/** A walking player, as it is drawn in the game. */
export function walker(ctx: Ctx, x: number, y: number, size: number, angle: number, color = "#4caf50"): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(size, size);
  drawFigure(ctx, 0, 0, angle, color, PLAYER_OUTLINE, 0, null);
  ctx.restore();
}

export const START: Scene[] = [
  scene("hook1", (ctx, w, h, t) => {
    const near = ramp(t, said("hook1", "I mean"), said("hook1", "where it broke") + 0.2);
    cover(ctx, w, h, "p-wreck-old.jpg", 1.08 + 0.012 * t + near * 1.5, mix(0.5, BREAK.x, near), mix(0.5, BREAK.y, near));
    tag(ctx, "Version 1 of the new wrecks · Dec 27");
    circled(ctx, t, said("hook1", "where it broke"), w / 2, h / 2, 430, 300);
  }),
  scene("hook2", (ctx, w, h, t) => {
    fill(ctx, w, h, "#e2cb92");
    for (let i = 0; i < 900; i++) {
      ctx.fillStyle = random(i) < 0.5 ? "rgba(140, 104, 52, 0.25)" : "rgba(255, 248, 220, 0.5)";
      ctx.fillRect(random(i + 0.3) * w, random(i + 0.6) * h, 4, 4);
    }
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
    fill(ctx, w, h);
    const from = line("way1").from;
    const v = ramp(t, from + 0.4, from + 2.6);
    words(ctx, "Software developer", w / 2, h * 0.34, 70, "#dfe4f2", { align: "center", weight: 800 });
    ctx.fillStyle = "#2c3244";
    ctx.fillRect(w * 0.14, h * 0.5, w * 0.72, 16);
    ctx.fillStyle = "#e8c467";
    ctx.fillRect(w * 0.14, h * 0.5, w * 0.72 * v, 16);
    for (let year = 1; year <= 8; year++) {
      if (v * 8 < year - 0.05) continue;
      const x = w * (0.14 + (0.72 * year) / 8);
      ctx.beginPath();
      ctx.arc(x, h * 0.5 + 8, 24, 0, Math.PI * 2);
      ctx.fill();
      words(ctx, String(year), x, h * 0.5 + 74, 46, "#ffe9b0", { align: "center", weight: 800 });
      ctx.fillStyle = "#e8c467";
    }
    words(ctx, "years", w / 2, h * 0.69, 50, "#aeb8d4", { align: "center" });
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
    const away = ramp(t, said("way4", "barely") - 0.3, said("way4", "barely") + 0.9);
    cover(ctx, w, h, "town-now.jpg", 1.1);
    const s = t - line("way4").from;
    for (const [i, x] of [700, 1010, 1230].entries()) walker(ctx, x + 50 * Math.sin(s * 0.9 + i * 2), 560 + 90 * Math.cos(s * 0.7 + i), 2.2, s * 0.9 + i * 2, ["#4caf50", "#e53935", "#1e62d8"][i]);
    fill(ctx, w, h, "#14161d", 1 - away);
    ctx.save();
    ctx.translate(mix(0, w * 0.5, away), mix(0, h * 0.98, away));
    ctx.scale(mix(1, 0.04, away), mix(1, 0.04, away));
    for (let i = 0; i < 9; i++) editor(ctx, { x: 20 + (i % 3) * 632, y: 15 + Math.floor(i / 3) * 355, w: 616, h: 340, lines: 4000, checked: 0, scroll: i * 30 + s * (16 + i * 4), title: ["world", "attacks", "quests", "bank", "music", "bosses", "map", "pets", "chat"][i] + ".ts" });
    ctx.restore();
  }),
  scene("way5", (ctx, w, h, t) => {
    const s = t - line("way5").from;
    const dive = said("way5", "dive in") - 0.3;
    const wall = said("way5", "maybe");
    ctx.save();
    cover(ctx, w, h, "p-statues.jpg", 1.5, 0.35 + Math.min(s, 6) * 0.03, 0.6);
    const x = w * 0.5;
    const fog = ctx.createRadialGradient(x, h / 2, 90, x, h / 2, 560 - 170 * ramp(t, wall, wall + 2));
    fog.addColorStop(0, "rgba(12, 14, 22, 0)");
    fog.addColorStop(1, "rgba(12, 14, 22, 0.97)");
    ctx.fillStyle = fog;
    ctx.fillRect(0, 0, w, h);
    walker(ctx, x, h / 2, 4, 0.1 * Math.sin(s * 3));
    words(ctx, "?", x + 300, h / 2, 260 * pop(t, wall), "#ffe08a", { align: "center", weight: 900 });
    ctx.restore();
    const back = pop(t, dive, 15);
    if (back > 0) {
      ctx.save();
      ctx.translate(w / 2, h / 2);
      ctx.scale(back, back);
      const good = t > said("way5", "fix it");
      editor(ctx, { x: -825, y: -480, w: 1650, h: 880, lines: 25, checked: 0, wrong: good ? "good" : "red", title: "world.ts" });
      ctx.restore();
    }
  }),
];
const INK_SHADE = "rgba(14, 16, 24, 0.82)";
