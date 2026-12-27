import * as C from "./colors";
import { flag, type Drawing } from "./built";
import { around, randomOf, see, tinted, type Pen } from "./pen";

/** The outline of a hull with its bow to the right: half as long, half as wide. */
const hull = (long: number, wide: number, stern = 0.72): number[] => [
  -long, -wide * stern, -long * 0.6, -wide * 0.95, 0, -wide, long * 0.5, -wide * 0.86, long * 0.82, -wide * 0.42, long * 1.04, 0,
  long * 0.82, wide * 0.42, long * 0.5, wide * 0.86, 0, wide, -long * 0.6, wide * 0.95, -long, wide * stern, -long * 1.03, 0,
];
const deckLines = (p: Pen, long: number, wide: number) => {
  for (let y = -wide * 0.72; y <= wide * 0.72; y += 5) {
    const part = 1 - (Math.abs(y) / wide) ** 2 * 0.45;
    p.line([-long * 0.9, y, long * 0.78 * part, y], 0.7, see("#24130a", 0.45));
  }
};
const cannon = (p: Pen, x: number, y: number, turn: number) => p.part(x, y, turn, 1, () => {
  p.high(2).box(-3, 0, 12, 9, C.DARK_WOOD).high(3).horn(-8, 0, 13, 0, 7.5, 5.4, "#3a3e44").high(0).oval(13, 0, 1.4, 2.5, "#101010").ball(-9, 0, 2, "#3a3e44");
});
/** A yard with its sail, seen from above: a bulging cloth across the ship. */
const sail = (p: Pen, x: number, half: number, color: string, torn = false) => {
  p.high(11).rod([x, -half, x, half], 3.6, C.DARK_WOOD);
  const edge: number[] = [];
  for (let i = 0; i <= 10; i++) {
    const v = -1 + i / 5;
    edge.push(x + 5 + (1 - v * v) * 15 - (torn && i % 3 === 1 ? 11 : 0), v * half * 0.94);
  }
  p.high(9).smooth([x + 1, -half * 0.94, ...edge, x + 1, half * 0.94, x - 1, 0], color, 0.35).high(0);
  for (const v of [-0.5, 0, 0.5]) p.line([x + 2, v * half, x + 15, v * half], 0.8, see("#000000", 0.25));
};

export const SEA: Record<string, Drawing> = {
  // The ship of the pirates: black sails with a skull, cannons on both sides.
  pirateShip: { reach: 168, draw: (p) => {
    p.glow(0, 0, 160, "#0a3f6d", 0.35);
    p.high(9).rod([120, 0, 156, 0], 5, C.WOOD).smooth(hull(126, 40), "#3b271a", 0.3).high(0);
    p.smooth(hull(119, 34), "#8d6239", 0.14);
    deckLines(p, 116, 32);
    p.high(6).smooth([-122, -27, -96, -34, -74, -35, -74, 35, -96, 34, -122, 27, -125, 0], "#6f4627").high(0);
    for (let y = -26; y <= 26; y += 6) p.line([-118, y, -78, y], 0.7, see("#24130a", 0.5));
    p.high(3).box(-74, 0, 4, 66, C.DARK_WOOD).disc(-96, 0, 8, C.DARK_WOOD).high(0).disc(-96, 0, 5, "#6f4627");
    around(8, (a) => p.line([-96, 0, -96 + Math.cos(a) * 9.5, Math.sin(a) * 9.5], 1.2, C.PALE_WOOD));
    p.high(2).box(10, 0, 24, 20, C.DARK_WOOD).high(0);
    for (let x = 1; x < 22; x += 5) p.line([x, -9, x, 9], 1.2, "#1b100a");
    for (const x of [-46, -14, 34, 62]) for (const s of [-1, 1]) cannon(p, x, s * 27, (s * Math.PI) / 2);
    sail(p, -52, 46, "#26232a");
    sail(p, 40, 50, "#201d24");
    p.high(1).ball(50, 0, 8, C.BONE).high(0).box(58, 0, 5, 8, C.BONE).disc(51, -3.2, 2, C.DARK).disc(51, 3.2, 2, C.DARK);
    for (const s of [-1, 1]) p.line([46, s * 12, 60, -s * 12], 2.4, C.BONE);
    p.ball(50, 0, 7, C.BONE).disc(52, -2.8, 1.9, C.DARK).disc(52, 2.8, 1.9, C.DARK);
    for (const x of [-52, 40]) p.high(12).ball(x, 0, 6.5, C.WOOD).high(0).disc(x, 0, 3.4, C.DARK_WOOD);
    flag(p, -122, 0, -30, 18, "#1f1d22");
    p.high(0);
  } },
  // A merchant that sank up to its deck: green water lies over the low side.
  sunkenShip: { reach: 150, draw: (p) => {
    p.glow(0, 0, 145, "#0a4a5d", 0.5);
    p.high(4).smooth(hull(118, 38), "#4c3a2a", 0.3).high(0).smooth(hull(110, 32), "#7b6245", 0.14);
    deckLines(p, 108, 30);
    for (const [x, y, rx, ry] of [[-30, -8, 22, 12], [48, 10, 17, 9]]) p.blob(x, y, rx, ry, "#11222a", x + 90, 0.2);
    for (let x = -46; x <= -14; x += 8) p.rod([x, -19, x, 5], 2.6, "#5c4933");
    p.high(8).rod([-70, 6, 22, -42], 7, C.GREY_WOOD).rod([-24, -40, -4, -2], 3.6, C.GREY_WOOD).high(3);
    p.smooth([-22, -36, 4, -34, 22, -26, 30, -6, 14, -10, 8, 6, 0, -8, -8, 2], "#c9c3ae", 0.3).high(0);
    p.high(5).ball(56, -4, 6, C.DARK_WOOD).high(0);
    // The water: over the stern and the lower side.
    p.faint(0.62, () => p.smooth([-128, -34, -92, -30, -76, -8, -40, 8, 0, 14, 44, 20, 92, 14, 122, 6, 112, 34, 50, 48, -20, 50, -90, 46, -130, 28], "#1d7f98", 0.2));
    for (const [x, y] of [[-88, -14], [-50, 14], [0, 22], [52, 26], [90, 18]]) p.line([x - 13, y, x, y - 3, x + 13, y], 1.6, see("#d8f4f6", 0.75));
    p.high(2).leaves(-96, 6, 8, "#4c7d3b", 5).leaves(70, 26, 7, "#4c7d3b", 6).high(0);
  } },
  // Half of a broken ship with its bow to the right: ribs stick out where it broke.
  wreckBow: { reach: 104, draw: (p, look) => {
    p.glow(-10, 0, 90, "#2a2218", 0.4);
    p.high(7).smooth([-52, -36, -20, -39, 24, -34, 56, -20, 84, 0, 56, 20, 24, 34, -20, 39, -52, 36, -34, 12, -50, -8], "#51381f", 0.3).high(0);
    p.smooth([-42, -29, 0, -32, 40, -22, 68, 0, 40, 22, 0, 32, -42, 29, -22, 8, -40, -8], look === 1 ? "#80705a" : "#8f6a42", 0.14);
    for (let y = -24; y <= 24; y += 6) p.line([-30, y, 44 - Math.abs(y) * 0.8, y], 0.7, see("#24130a", 0.5));
    p.blob(-6, 6, 15, 10, "#1b120c", 4, 0.25).blob(28, -8, 9, 6, "#1b120c", 6, 0.25);
    for (const y of [-34, -24, 24, 34]) p.high(5).horn(-44, y, -78, y * 1.18, 6, 2.4, C.WOOD, y > 0 ? -8 : 8);
    p.high(4).rod([80, 0, 98, 0], 5, C.WOOD).disc(20, 10, 4, C.DARK_WOOD);
    if (look === 1) p.high(2).leaves(-20, -22, 9, C.MOSS, 4).leaves(34, 14, 7, C.MOSS, 6);
    p.high(0);
  } },
  // The other half: the stern with its cabin.
  wreckStern: { reach: 100, draw: (p, look) => {
    p.glow(10, 0, 88, "#2a2218", 0.4);
    p.high(7).smooth([-62, -30, -30, -37, 20, -38, 50, -34, 34, -10, 52, 12, 40, 36, 0, 39, -34, 37, -62, 30, -66, 0], "#51381f", 0.3).high(0);
    p.smooth([-56, -24, -26, -31, 14, -32, 38, -27, 24, -8, 40, 10, 30, 29, -26, 31, -56, 24, -59, 0], look === 1 ? "#80705a" : "#8f6a42", 0.14);
    for (let y = -24; y <= 24; y += 6) p.line([-52, y, 26, y], 0.7, see("#24130a", 0.5));
    p.high(6).box(-40, 0, 32, 54, "#6f4627").high(0);
    for (let y = -22; y <= 22; y += 6) p.line([-54, y, -26, y], 0.7, see("#24130a", 0.5));
    p.box(-23, 0, 5, 12, "#1b120c").blob(8, -12, 10, 8, "#1b120c", 9, 0.25);
    for (const y of [-33, -20, 22, 33]) p.high(5).horn(42, y, 76, y * 1.15, 6, 2.4, C.WOOD, y > 0 ? 8 : -8);
    p.high(0);
  } },
  // A mast that fell, with its torn sail over the ground. 0 white, 1 black, 2 red.
  fallenMast: { reach: 98, draw: (p, look) => {
    const cloth = ["#d8d0ba", "#2b282e", "#a3473a"][look % 3];
    p.high(2).smooth([-24, -4, 8, -8, 42, -10, 58, 6, 48, 26, 52, 44, 34, 34, 22, 48, 10, 30, -6, 42, -14, 22, -30, 26], cloth, 0.3).high(0);
    for (const [x1, y1, x2, y2] of [[-14, 2, -8, 30], [10, 0, 14, 34], [34, -2, 36, 30]]) p.line([x1, y1, (x1 + x2) / 2 + 4, (y1 + y2) / 2, x2, y2], 1, see("#000000", 0.28));
    p.high(5).horn(-88, 4, 90, -6, 9, 5, C.GREY_WOOD).rod([18, -34, 22, 36], 4, C.GREY_WOOD).high(0);
    for (const x of [-50, 0, 62]) p.line([x, -6, x, 6], 1.6, C.ROPE);
  } },
  // The ribs of a small ship in the sand.
  ribs: { reach: 66, draw: (p) => {
    p.glow(0, 0, 60, "#4a3a22", 0.4).high(3).rod([-52, 0, 54, 0], 6, C.GREY_WOOD);
    for (let i = 0; i < 6; i++) for (const s of [-1, 1]) p.high(6).horn(-42 + i * 16, 0, -46 + i * 16, s * (28 - Math.abs(i - 2) * 3), 5.5, 2, C.GREY_WOOD, s * -6);
    p.high(0);
  } },
  // A small open boat with its bow to the right. 0 blue, 1 red, 2 green, 3 white, 4 a wreck.
  rowboat: { reach: 48, draw: (p, look) => {
    const paint = [C.BLUE, C.RED, "#4f7d5a", "#d9d3c3", C.GREY_WOOD][look % 5];
    p.high(5).smooth(hull(36, 14, 0.8), paint, 0.3).high(0).smooth(hull(31, 10.5, 0.8), "#8d6239", 0.2).smooth(hull(28, 8, 0.8), "#6a4526", 0.1);
    for (const x of [-17, 0, 15]) p.high(2).box(x, 0, 5.5, 19 - Math.abs(x) * 0.3, C.PALE_WOOD);
    if (look !== 4) for (const s of [-1, 1]) p.high(3).rod([-8, s * 5, 14, s * 17], 2, C.PALE_WOOD).oval(18, s * 19, 6, 2.4, C.PALE_WOOD, s * 0.5);
    else p.high(0).blob(-8, 2, 8, 5, "#1b120c", 3, 0.3);
    p.high(0);
  } },
  canoe: { reach: 48, draw: (p, look) => {
    p.high(4).smooth([-42, 0, -26, -8, 0, -10, 26, -8, 42, 0, 26, 8, 0, 10, -26, 8], ["#8a5f38", "#6f7f45"][look % 2], 0.3).high(0).smooth([-34, 0, -22, -5, 0, -6.5, 22, -5, 34, 0, 22, 5, 0, 6.5, -22, 5], "#4a301c", 0.1);
    for (const x of [-14, 14]) p.box(x, 0, 4, 12, C.PALE_WOOD);
    p.high(2).rod([-18, -3, 20, 4], 2, C.PALE_WOOD).oval(24, 5, 6, 2.6, C.PALE_WOOD, 0.2).high(0);
  } },
  // Logs tied together, with a mast and a rag for a sail.
  raft: { reach: 62, draw: (p) => {
    for (let i = 0; i < 7; i++) p.high(3).rod([-40 + (i % 3) * 4, -27 + i * 9, 40 - (i % 2) * 6, -27 + i * 9], 9, i % 2 ? C.WOOD : "#7a6146");
    for (const x of [-26, 24]) p.high(1).line([x, -31, x, 31], 2.6, C.ROPE);
    p.high(7).rod([-4, -30, -4, 30], 3.4, C.DARK_WOOD).smooth([-3, -27, 14, -17, 19, 0, 13, 18, -3, 26], C.CLOTH, 0.3).box(8, 4, 9, 9, "#b5523f", 0.2).high(0);
    p.ball(-4, 0, 3.4, C.DARK_WOOD);
  } },
  cannon: { reach: 24, draw: (p) => cannon(p, 0, 0, 0) },
  // Posts with rope at the edge of a quay.
  bollard: { reach: 14, draw: (p) => {
    p.high(5).ball(0, 0, 6.5, "#4a4038").high(0);
    p.ctx.beginPath();
    p.ctx.arc(0, 0, 7.6, 0, Math.PI * 2);
    p.ctx.lineWidth = 2.2;
    p.ctx.strokeStyle = C.ROPE;
    p.ctx.stroke();
  } },
  // Water full of colors in a hollow of the rocks: anemones, starfish, shells and weed.
  tidePool: { reach: 58, draw: (p, look) => {
    const random = randomOf(look + 5);
    p.high(3).blob(0, 0, 46, 35, "#7c756a", look + 2, 0.13).high(0).blob(0, 0, 38, 28, "#d9c792", look + 3, 0.12, 0.1).blob(0, 0, 34, 24, "#3fa5a4", look + 4, 0.12, 0.25).blob(-2, -1, 23, 15, "#247f8c", look + 5, 0.16, 0.2);
    for (let i = 0; i < 13; i++) {
      const [a, far] = [random() * 7, 0.45 + random() * 0.5];
      const [x, y] = [Math.cos(a) * 30 * far, Math.sin(a) * 20 * far];
      const kind = i % 5;
      if (kind === 0) p.dots(x, y, 0.1, 1, 0.1, ["#fff"]), around(9, (b) => p.line([x, y, x + Math.cos(b) * 5, y + Math.sin(b) * 5], 1.5, ["#e86aa0", "#8adf7c", "#f5a05a"][i % 3])), p.ball(x, y, 2, "#ffe0ef");
      if (kind === 1) around(5, (b) => p.horn(x, y, x + Math.cos(b) * 6, y + Math.sin(b) * 6, 3.6, 1.2, i % 2 ? "#e2663a" : "#d43f5c")), p.ball(x, y, 1.7, "#f2955c");
      if (kind === 2) p.ball(x, y, 2.6, "#2f2a4a");
      if (kind === 3) p.oval(x, y, 3.2, 2.2, "#f0e3cf", a);
      if (kind === 4) for (const k of [-3, 0, 3]) p.line([x + k, y + 4, x + k * 1.6, y, x + k, y - 5], 1.3, "#3e8f4a");
    }
    p.line([-24, -8, -12, -14, 2, -15], 1.5, see("#ffffff", 0.7)).line([14, 14, 24, 9], 1.2, see("#ffffff", 0.5));
    around(6, (a, i) => p.high(3).rock(Math.cos(a) * 43, Math.sin(a) * 33, 6 + (i % 3) * 2, i % 2 ? "#8d867a" : "#6d675e", i + look * 9), look);
    p.high(0);
  } },
  shells: { reach: 22, draw: (p) => {
    for (const [x, y, c] of [[-10, -4, "#f3d9c5"], [6, -8, "#e8a99a"], [12, 6, "#f6efe0"], [-3, 8, "#d8b0d0"]] as const) {
      p.high(1).poly([x - 4, y + 2, x - 3, y - 3, x, y - 4.4, x + 3, y - 3, x + 4, y + 2, x, y + 4.4], c).high(0);
      for (const k of [-2, 0, 2]) p.line([x, y + 3.6, x + k, y - 3], 0.5, tinted(c, 0.6));
    }
  } },
  // A golden harp that lies against a rock.
  harp: { reach: 36, draw: (p) => {
    p.high(4).rock(-4, 4, 19, "#8e96a0", 4).high(6).horn(-15, 15, -11, -20, 7, 4, C.GOLD, -5).horn(-11, -20, 17, -10, 4, 6, C.GOLD, -8).horn(17, -10, -15, 15, 5, 7, C.GOLD, -3).high(0);
    for (let i = 1; i < 7; i++) p.line([-12 + i * 3.8, -19 + i * 1.1, -15 + i * 3.6, 12 - i * 3], 0.7, "#fff6d2");
  } },
  // A sharp black rock with foam around it.
  seaRock: { reach: 46, draw: (p, look) => {
    p.faint(0.55, () => p.blob(0, 0, 35, 30, "#d6eef0", look + 3, 0.2, 0.05)).faint(0.9, () => p.blob(0, 0, 30, 25, "#2b7f97", look + 4, 0.2, 0.1));
    p.high(8).rock(-2, -1, 22, "#4c5058", look + 11).high(5).rock(13, 10, 11, "#565b63", look + 12).rock(-15, 11, 8, "#454950", look + 13).high(0);
    p.line([-26, 14, -14, 21, 2, 22], 2, see("#ffffff", 0.8)).line([12, 21, 25, 13], 1.8, see("#ffffff", 0.7));
  } },
  // An arm of the kraken that rises from the deep.
  tentacle: { reach: 62, draw: (p, look) => {
    p.faint(0.6, () => p.oval(-26, 10, 20, 15, "#dff4f5")).oval(-26, 10, 15, 11, "#0b3552");
    const s = look % 2 ? -1 : 1;
    const points = [-26, 10, -10, 22 * s, 14, 18 * s, 26, -2 * s, 18, -20 * s, 2, -18 * s, 4, -6 * s];
    const color = "#8d3f62";
    // Thinner towards its tip.
    const arm = [...Array(61)].map((_, i) => {
      const k = Math.min(5.999, i / 10);
      const [n, u] = [Math.floor(k), k - Math.floor(k)];
      const at = (m: number, axis: number) => points[Math.max(0, Math.min(6, m)) * 2 + axis];
      return [0, 1].map((axis) => at(n, axis) * (1 - u) + at(n + 1, axis) * u);
    });
    const soft = arm.map((_, i) => [0, 1].map((axis) => arm.slice(Math.max(0, i - 6), i + 7).reduce((sum, q) => sum + q[axis], 0) / arm.slice(Math.max(0, i - 6), i + 7).length));
    soft.forEach(([x, y], i) => p.high(i % 6 ? 0 : 6).disc(x, y, 10.5 - i * 0.145, tinted(color, 0.85 + i * 0.004), 0.3).high(0));
    for (const [x, y] of [[-6, 17], [4, 19], [14, 15], [21, 6], [22, -4]]) p.disc(x * 0.93, y * 0.86 * s, 1.7, "#e9b3c3");
  } },
  // Dark water that turns into the deep; its spiral moves.
  abyss: { reach: 190, draw: (p) => {
    p.glow(0, 0, 185, "#03253f", 0.95).glow(0, 0, 120, "#021626", 0.95).glow(0, 0, 60, "#000509", 1);
  } },
  // Big stones on the beach that spell HELP.
  help: { reach: 84, draw: (p) => {
    const strokes = [[-60, -14, -60, 14], [-44, -14, -44, 14], [-60, 0, -44, 0], [-28, -14, -28, 14], [-28, -14, -13, -14], [-28, 0, -16, 0], [-28, 14, -13, 14], [4, -14, 4, 14], [4, 14, 18, 14], [34, -14, 34, 14], [34, -14, 48, -10], [48, -10, 47, 1], [47, 1, 34, 2]];
    strokes.forEach(([x1, y1, x2, y2], k) => {
      const n = Math.max(2, Math.round(Math.hypot(x2 - x1, y2 - y1) / 6.5));
      for (let i = 0; i <= n; i++) p.high(2).rock(x1 + ((x2 - x1) * i) / n, y1 + ((y2 - y1) * i) / n, 3.8, "#8f877a", k * 7 + i);
    });
    p.high(0);
  } },
  // In red paint: here it is.
  redCross: { reach: 34, draw: (p) => {
    for (const s of [-1, 1]) p.high(0).line([-22, -20 * s, -4, -5 * s, 21, 20 * s], 8.5, see("#a8231a", 0.9)).line([-20, -19 * s, -2, -4 * s, 18, 17 * s], 3, see("#d8493a", 0.8));
  } },
  // A hole in the ground with the sand beside it and a shovel.
  digSite: { reach: 48, draw: (p, look) => {
    const soil = look === 1 ? "#6b4f34" : "#d3b678";
    p.high(4).blob(22, 14, 19, 13, tinted(soil, 1.05), 5, 0.2).high(0).dots(22, 14, 13, 30, 1, [tinted(soil, 0.75), tinted(soil, 1.25)], 4);
    p.blob(-8, -4, 23, 17, tinted(soil, 0.62), 7, 0.12).blob(-7, -3, 17, 12, "#2c1f14", 8, 0.12, 0.05);
    p.high(5).rod([20, 18, 34, -16], 2.8, C.PALE_WOOD).poly([14, 16, 24, 19, 20, 31, 13, 28], C.STEEL).high(0);
  } },
};
