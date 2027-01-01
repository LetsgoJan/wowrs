import { clamp01, mix, pop, ramp, type Ctx } from "../shorts/draw";
import { bump, circled, fill, panel, scene, stamp, tag, words, type Scene } from "./look";
import { cover, mapAt, mapName, MAP_COUNT } from "./pictures";
import { line, said } from "./times";

/** The town: every change comes at the word that asks for it. */

/** Where the middle of the square is: on the screen, and in tiles in the versions of the map. */
const X = 700;
const Y = 500;
const FIRST = { x: 38.5, y: 50.5, s: 15.5 };
const ROUND = { x: 106, y: 135, s: 4 };
const LARGE = { x: 767, y: 687, s: 4 };
const TODAY = { x: 1449, y: 620 };
/** What is square in the first version: the square, the wall and the houses, in tiles. */
const SQUARES = [[32, 42, 45, 59], [18.5, 22, 59, 79], [21, 25, 29, 31], [45, 25, 54, 31], [21, 40, 27, 45], [48, 39, 54, 44], [21, 61, 29, 67], [45, 62, 53, 69], [24, 70, 30, 75]];

const sea = (ctx: Ctx, w: number, h: number) => {
  // The maps are smaller than the screen: forest on the left, sea on the right.
  fill(ctx, w, h, "#4e4a0b");
  ctx.fillStyle = "#0072ff";
  ctx.fillRect(w * 0.7, 0, w * 0.3, h);
};
const first = (ctx: Ctx, w: number, h: number) => {
  sea(ctx, w, h);
  mapAt(ctx, mapName(1), FIRST.x, FIRST.y, X, Y, FIRST.s);
};
const round = (ctx: Ctx, w: number, h: number, version: number) => {
  sea(ctx, w, h);
  mapAt(ctx, mapName(version), ROUND.x, ROUND.y, X, Y, ROUND.s);
};
const large = (ctx: Ctx, version: number) => {
  // East of the map there is only sea.
  ctx.fillStyle = "#0072ff";
  ctx.fillRect(1500, 0, 420, 1080);
  mapAt(ctx, mapName(version), LARGE.x, LARGE.y, X + 160, Y, LARGE.s);
};
/** Shows `draw` only within a circle that grows. */
function within(ctx: Ctx, x: number, y: number, r: number, draw: () => void): void {
  if (r <= 0) return;
  ctx.save();
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.clip();
  draw();
  ctx.restore();
  if (r > 1900) return;
  ctx.strokeStyle = "rgba(255, 255, 255, 0.85)";
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.stroke();
}
/** What was asked, as a small note at the right. */
function asked(ctx: Ctx, t: number, notes: readonly (readonly [string, number])[]): void {
  notes.forEach(([text, at], i) => {
    const v = pop(t, at, 15);
    if (v <= 0) return;
    ctx.save();
    ctx.translate(1890 + (1 - v) * 600, 180 + i * 110);
    ctx.font = '700 38px "Segoe UI"';
    const width = ctx.measureText(text).width + 60;
    panel(ctx, -width, -40, width, 80, "rgba(15, 17, 24, 0.9)", "#8ed46a");
    words(ctx, text, -width + 30, 2, 38, "#ffffff", { weight: 700 });
    ctx.restore();
  });
}

export const TOWN: Scene[] = [
  scene("town1", (ctx, w, h, t) => {
    fill(ctx, w, h);
    const { from, to } = line("town1");
    const text = "Actually, you didn't build anything. AI did it for you.";
    const v = pop(t, from, 15);
    ctx.save();
    ctx.translate(w / 2, h / 2 - 20);
    ctx.scale(v, v);
    panel(ctx, -740, -130, 1480, 260, "#262b3a", "#4a5270", 30);
    ctx.fillStyle = "#6f7fb0";
    ctx.beginPath();
    ctx.arc(-640, 0, 56, 0, Math.PI * 2);
    ctx.fill();
    words(ctx, "?", -640, 4, 70, "#fff", { align: "center", weight: 900 });
    words(ctx, "somebody on the internet", -550, -58, 34, "#aeb8d4");
    words(ctx, text.slice(0, Math.ceil(text.length * clamp01((t - from) / (to - from - 0.3)))), -550, 20, 47, "#ffffff", { weight: 700 });
    ctx.restore();
  }),
  scene("town2", (ctx, w, h, t) => {
    const from = line("town2").from;
    const built = ramp(t, from + 0.9, from + 4);
    fill(ctx, w, h);
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 0, w, h * built);
    ctx.clip();
    first(ctx, w, h);
    ctx.restore();
    const at = said("town2", "the word");
    SQUARES.forEach(([x0, y0, x1, y1], i) => {
      const v = clamp01((t - at - i * 0.13) / 0.2);
      if (v <= 0) return;
      ctx.strokeStyle = `rgba(255, 226, 60, ${v})`;
      ctx.lineWidth = 9;
      ctx.strokeRect(X + (x0 - FIRST.x) * FIRST.s, Y + (y0 - FIRST.y) * FIRST.s, (x1 - x0) * FIRST.s, (y1 - y0) * FIRST.s);
    });
    if (built > 0.1) tag(ctx, "Version 1 · Dec 12");
  }),
  scene("town3", (ctx, w, h, t) => {
    const at = said("town3", "this is");
    bump(ctx, t, at + 0.12);
    first(ctx, w, h);
    tag(ctx, "Version 1 · Dec 12");
    stamp(ctx, t, at, X + 120, Y, 200, -0.16, 1 - ramp(t, line("town3").to - 0.3, line("town3").to + 0.3));
  }),
  scene("town4", (ctx, w, h, t) => {
    first(ctx, w, h);
    const [circle, shapes, wall] = [said("town4", "circle"), said("town4", "more interesting"), said("town4", "wall")];
    const r = 190 * ramp(t, circle - 0.3, circle + 0.4) + 180 * ramp(t, shapes, shapes + 0.7) + 1900 * ramp(t, wall, wall + 1.2) ** 2;
    within(ctx, X, Y, r, () => round(ctx, w, h, 2));
    tag(ctx, t < wall ? "Version 1 · Dec 12" : "Version 2 · Dec 12");
    asked(ctx, t, [["Make the square a circle", said("town4", "turn")], ["Give the houses shapes", said("town4", "give")], ["Let the wall curve", said("town4", "let")]]);
  }),
  scene("town5", (ctx, w, h, t) => {
    round(ctx, w, h, 2);
    const paths = said("town5", "paths");
    within(ctx, X, Y, 1950 * ramp(t, paths, paths + 1.4) ** 1.5, () => round(ctx, w, h, 3));
    const gates = said("town5", "gates");
    for (const [x, y] of [[106, 28], [212, 135], [106, 219], [33, 135]]) circled(ctx, t, gates, X + (x - ROUND.x) * 4, Y + (y - ROUND.y) * 4, 52);
    tag(ctx, "Version 3 · Dec 12");
    asked(ctx, t, [["Paths to the houses", paths], ["Gates for the roads", gates]]);
  }),
  scene("town6", (ctx, _w, _h, t) => {
    large(ctx, 18);
    const fix = (at: number, x: number, y: number, r: number) => {
      const v = ramp(t, at + 0.75, at + 1.15);
      if (v > 0) within(ctx, x, y, r * v, () => large(ctx, 19));
      circled(ctx, t, at, x, y, r * 0.9, r * 0.8, at + 0.95);
    };
    const all = ramp(t, line("town6").to - 0.5, line("town6").to + 0.1);
    fix(said("town6", "forest"), X + 160 - 420, Y - 330, 290);
    fix(said("town6", "roads"), X + 160 + 10, Y + 330, 230);
    fix(said("town6", "town square"), X + 160, Y, 190);
    if (all > 0) within(ctx, X + 160, Y, 1950 * all, () => large(ctx, 19));
    tag(ctx, all > 0.5 ? "Version 19 · Dec 14" : "Version 18 · Dec 14");
  }),
  scene("town7", (ctx, w, h, t) => {
    const { from } = line("town7");
    const today = said("town7", "and this is");
    const version = Math.min(42, 19 + Math.floor(clamp01((t - from) / (today - from)) * 24));
    large(ctx, version);
    const v = ramp(t, today, today + 0.8);
    ctx.save();
    ctx.globalAlpha = v;
    cover(ctx, w, h, "town-now.jpg", 1.25 - 0.06 * (t - today));
    ctx.restore();
    tag(ctx, v > 0.5 ? "Today" : `Version ${version}`);
  }),
  scene("town8", (ctx, w, h, t) => {
    const from = line("town8").from;
    const v = ramp(t, from, from + 2.7);
    fill(ctx, w, h, "#0072ff");
    const fit = h / 1250;
    const s = 6 * (fit / 6) ** v;
    // The place under the middle of the screen goes from the town to the middle of the world, as fast as the zoom.
    const k = (s - fit) / (6 - fit);
    mapAt(ctx, mapName(MAP_COUNT), mix(980, TODAY.x, k), mix(625, TODAY.y, k), w / 2, h / 2, s);
    tag(ctx, "The whole world today");
  }),
];
