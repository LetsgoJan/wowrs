import { clamp01, mix, pop, ramp, type Ctx } from "../shorts/draw";
import { bump, circled, fill, panel, scene, stamp, tag, words, type Scene } from "./look";
import { mapAt, mapName, MAP_COUNT, picture } from "./pictures";
import { line, said } from "./times";

/** The town: every change comes at the word that asks for it. Every picture is drawn by the game of that day, so the houses get better too. */

/** The middle of the square in the pictures of the towns. */
const SQUARE = { first: { x: 844, y: 540 }, later: { x: 880, y: 590 } };
/** What is square in the first version: the square, the wall and the houses, in tiles of its map. */
const SQUARES = [[32, 42, 45, 59], [18.5, 22, 59, 79], [21, 25, 29, 31], [45, 25, 54, 31], [21, 40, 27, 45], [48, 39, 54, 44], [21, 61, 29, 67], [45, 62, 53, 69], [24, 70, 30, 75]];
const onFirst = (x: number, y: number) => [960 + (x - 46) * 15.5, 540 + (y - 50.5) * 15.5] as const;

/** The pictures of the first days stop where the map did: beside it the forest and the sea go on. */
function beside(ctx: Ctx, version: string): void {
  if (version === "v1") {
    // As in a mirror.
    for (const edge of [249, 1795]) {
      ctx.save();
      ctx.beginPath();
      if (edge < 960) ctx.rect(0, 0, edge, 1080);
      else ctx.rect(edge, 0, 1920 - edge, 1080);
      ctx.clip();
      ctx.translate(edge * 2, 0);
      ctx.scale(-1, 1);
      ctx.drawImage(picture("town-v1.jpg"), 0, 0);
      ctx.restore();
    }
    return;
  }
  // The thick forest of a later version, twice: also in a mirror, so that it goes on.
  const forest = picture("town-v18.jpg");
  const [x, w] = [226, 184];
  const piece = (from: number, high: number, to: number, flipped: boolean) => {
    for (const side of [1, -1]) {
      ctx.save();
      ctx.translate(178, to + (flipped ? high : 0));
      ctx.scale(side, flipped ? -1 : 1);
      ctx.drawImage(forest, x, from, w, high, -1, 0, w, high);
      ctx.restore();
    }
  };
  piece(0, 545, 0, false);
  if (version === "v2") piece(10, 535, 545, true);
  else {
    piece(545, 440, 545, false);
    piece(860, 110, 975, true);
  }
}
/** What the picture of a version does not have yet: from another place, or from another version. */
function town(ctx: Ctx, version: string): void {
  const image = picture(`town-${version}.jpg`);
  ctx.drawImage(image, 0, 0);
  if (["v1", "v2", "v3", "v3b", "v3c"].includes(version)) beside(ctx, version);
  if (["v18", "v19", "v42"].includes(version)) {
    ctx.drawImage(picture("town-v3c.jpg"), 1455, 672, 465, 408, 1446, 666, 474, 414);
    ctx.drawImage(image, 0, 880, 420, 108, 0, 980, 420, 108);
  }
  if (version === "v42") for (const [x, y, w, h] of [[1180, 860, 100, 90], [1290, 850, 160, 90], [1080, 990, 370, 90]]) ctx.drawImage(picture("town-v3c.jpg"), x + 6, y + 6, w, h, x, y, w, h);
}
/** Shows `draw` only within a circle that grows. */
function within(ctx: Ctx, x: number, y: number, r: number, draw: () => void, still = false): void {
  if (r <= 0) return;
  ctx.save();
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.clip();
  draw();
  ctx.restore();
  if (r > 1900 || still) return;
  ctx.strokeStyle = "rgba(255, 255, 255, 0.85)";
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.stroke();
}
function faint(ctx: Ctx, alpha: number, draw: () => void): void {
  if (alpha <= 0) return;
  ctx.save();
  ctx.globalAlpha = clamp01(alpha);
  draw();
  ctx.restore();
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
    const built = ramp(t, from + 0.9, from + 3.2);
    fill(ctx, w, h);
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 0, w, h * built);
    ctx.clip();
    town(ctx, "v1");
    ctx.restore();
    const at = said("town2", "the word");
    SQUARES.forEach(([x0, y0, x1, y1], i) => {
      const v = clamp01((t - at - i * 0.13) / 0.2);
      if (v <= 0) return;
      const [[ax, ay], [bx, by]] = [onFirst(x0, y0), onFirst(x1, y1)];
      ctx.strokeStyle = `rgba(255, 226, 60, ${v})`;
      ctx.lineWidth = 9;
      ctx.strokeRect(ax, ay, bx - ax, by - ay);
    });
    if (built > 0.1) tag(ctx, "Version 1 · Dec 12");
  }),
  scene("town3", (ctx, _w, _h, t) => {
    const at = said("town3", "this is");
    bump(ctx, t, at + 0.12);
    town(ctx, "v1");
    tag(ctx, "Version 1 · Dec 12");
    stamp(ctx, t, at, 960, 540, 220, -0.16, 1 - ramp(t, line("town3").to - 0.3, line("town3").to + 0.3));
  }),
  scene("town4", (ctx, _w, _h, t) => {
    town(ctx, "v1");
    const [circle, shapes, wall] = [said("town4", "circle"), said("town4", "more interesting"), said("town4", "wall")];
    const r = 185 * ramp(t, circle - 0.3, circle + 0.4) + 215 * ramp(t, shapes, shapes + 0.7) + 1900 * ramp(t, wall, wall + 1.2) ** 2;
    within(ctx, SQUARE.later.x, SQUARE.later.y, r, () => town(ctx, "v2"));
    tag(ctx, t < wall ? "Version 1 · Dec 12" : "Version 2 · Dec 12");
    asked(ctx, t, [["Make the square a circle", said("town4", "turn")], ["Give the houses shapes", said("town4", "give")], ["Let the wall curve", said("town4", "let")]]);
  }),
  scene("town5", (ctx, _w, _h, t) => {
    town(ctx, "v2");
    const [paths, gates, end] = [said("town5", "paths"), said("town5", "gates"), line("town5").to];
    within(ctx, SQUARE.later.x, SQUARE.later.y, 1950 * ramp(t, paths, paths + 1.4) ** 1.5, () => town(ctx, "v3"));
    // The roofs of an hour later.
    faint(ctx, ramp(t, end - 0.9, end - 0.1), () => town(ctx, "v3b"));
    for (const [x, y] of [[106, 28], [212, 135], [106, 219], [33, 135]]) circled(ctx, t, gates, 960 + (x - 122) * 5, 540 + (y - 125) * 5, 58, 58, end - 0.7);
    tag(ctx, "Version 3 · Dec 12");
    asked(ctx, t, [["Paths to the houses", paths], ["Gates for the roads", gates]]);
  }),
  scene("town6", (ctx, _w, _h, t) => {
    const { from, to } = line("town6");
    town(ctx, "v3b");
    faint(ctx, ramp(t, from, from + 0.4), () => town(ctx, "v3c"));
    faint(ctx, ramp(t, from + 0.5, from + 1), () => town(ctx, "v18"));
    const fix = (at: number, x: number, y: number, r: number) => {
      const v = ramp(t, at + 0.75, at + 1.15);
      if (v > 0) within(ctx, x, y, r * v, () => town(ctx, "v19"), v === 1);
      circled(ctx, t, at, x, y, r * 0.9, r * 0.8, at + 0.95);
    };
    fix(said("town6", "forest"), 330, 250, 300);
    fix(said("town6", "roads"), 880, 930, 210);
    fix(said("town6", "town square"), 880, 580, 200);
    const all = ramp(t, to - 0.5, to + 0.1);
    within(ctx, 880, 580, 1950 * all, () => town(ctx, "v19"));
    tag(ctx, all > 0.5 ? "Version 19 · Dec 14" : t < from + 0.8 ? "New roofs · Dec 12" : "Version 18 · Dec 14");
  }),
  scene("town7", (ctx, _w, _h, t) => {
    const from = line("town7").from;
    const today = said("town7", "and this is");
    town(ctx, "v19");
    faint(ctx, ramp(t, mix(from, today, 0.35), mix(from, today, 0.65)), () => town(ctx, "v42"));
    const v = ramp(t, today, today + 0.9);
    faint(ctx, v, () => town(ctx, "v64"));
    tag(ctx, v > 0.5 ? "Today" : t > mix(from, today, 0.5) ? "Version 42 · Dec 23" : "Version 19 · Dec 14");
  }),
  scene("town8", (ctx, w, h, t) => {
    const from = line("town8").from;
    const v = ramp(t, from + 0.2, from + 2.9);
    fill(ctx, w, h, "#0072ff");
    const fit = h / 1250;
    const s = 5 * (fit / 5) ** v;
    // The place under the middle of the screen goes from the town to the middle of the world, as fast as the zoom.
    const k = (s - fit) / (5 - fit);
    const [x, y] = [mix(980, 1465, k), mix(625, 610, k)];
    mapAt(ctx, mapName(MAP_COUNT), x, y, w / 2, h / 2, s);
    // The town as it is drawn in the game lies over its own place on the map, and fades.
    faint(ctx, 1 - ramp(t, from + 0.7, from + 1.7), () => {
      ctx.translate(w / 2 + (1465 - x) * s, h / 2 + (610 - y) * s);
      ctx.scale(s / 5, s / 5);
      ctx.translate(-960, -540);
      town(ctx, "v64");
    });
    tag(ctx, "The whole world today");
  }),
];
