import * as C from "./colors";
import type { Drawing } from "./built";
import { around, blobPoints, randomOf, see, tinted, type Pen } from "./pen";

const rune = (p: Pen, x: number, y: number, size: number, color: string, kind: number) => {
  const shapes = [[0, -1, 0, 1, 0, -1, 0.6, -0.4, 0, 0], [-0.5, 1, -0.5, -1, 0.5, 1, 0.5, -1], [0, -1, 0.6, 0, 0, 1, -0.6, 0, 0, -1], [-0.5, -1, 0, 0, 0.5, -1, 0, 0, 0, 1], [0, 1, 0, -1, -0.6, -0.2, 0, -1, 0.6, -0.2]];
  const s = shapes[kind % shapes.length];
  for (let i = 0; i + 3 < s.length; i += 2) p.line([x + s[i] * size, y + s[i + 1] * size, x + s[i + 2] * size, y + s[i + 3] * size], size * 0.3, color);
};
const circleLine = (p: Pen, r: number, width: number, color: string) => {
  p.ctx.beginPath();
  p.ctx.arc(0, 0, r, 0, Math.PI * 2);
  p.ctx.lineWidth = width;
  p.ctx.strokeStyle = color;
  p.ctx.stroke();
};
/** The light and the stone around the altar of water, ice, air, earth, nature, lava and fire. */
const ALTAR_GLOWS = [["#57b8f2", "#8f9a9e"], ["#a9ecff", "#a9b8c2"], ["#f3f6fa", "#a6a69c"], ["#e0a75c", "#7f7364"], ["#8ce36a", "#7d8a70"], ["#ff7a24", "#5b4d49"], ["#ffc23d", "#6b5750"]] as const;
const STATUE = [C.STONE, "#c9c5ba", "#7f8f6a", "#c9a95a", "#5c5766", "#8f9182", "#969385"];
/** Moss on the corners of the foot of a statue, and a strand of ivy across it. */
const overgrown = (p: Pen, look: number) => {
  const s = look === 5 ? 1 : -1;
  p.high(1).leaves(s * 16, 15, 6.5, C.MOSS, look).leaves(s * -17, 12, 4.5, C.MOSS, look + 1).leaves(s * -16, -16, 4, C.MOSS, look + 2).high(0);
  const ivy = [s * 19, 8, s * 12, 9, s * 7, 4, s * 2, 6, s * -5, 3, s * -9, 6];
  p.line(ivy, 1.2, "#3f5a26");
  for (let i = 0; i < ivy.length; i += 2) p.high(1).leaves(ivy[i], ivy[i + 1], 2.6, C.LEAF, look + i, 0.5);
  p.high(0);
};
/** 0 a warrior, 1 an angel, 2 a snake, 3 a king of gold, 4 dark, 5 an archer and 6 a mage, both a little overgrown. */
const statue = (p: Pen, look: number) => {
  const color = STATUE[look % STATUE.length];
  p.of("rock").high(4).box(0, 0, 42, 42, tinted(color, 0.72)).high(3).box(0, 0, 34, 34, tinted(color, 0.9)).high(9);
  if (look === 2) {
    p.high(0);
    circleLine(p, 11.5, 9, tinted(color, 0.6)), circleLine(p, 11.5, 7, color), circleLine(p, 10.6, 2, tinted(color, 1.3));
    p.high(8).horn(-6, -8, 6, 9, 9, 8, tinted(color, 1.1), -6).smooth([2, 6, 10, 5, 14, 12, 8, 18, 1, 14], tinted(color, 1.25)).high(0).ball(7, 9, 1.3, C.RED).ball(10.5, 11, 1.3, C.RED);
    return;
  }
  if (look === 1) for (const s of [-1, 1]) p.smooth([s * 4, -2, s * 16, -13, s * 25, -5, s * 21, 6, s * 13, 6, s * 5, 5], tinted(color, 1.1), 0.3);
  p.oval(0, 1, 13, 8, color).high(5).ball(0, 0, 6, tinted(color, 1.12));
  if (look === 0 || look === 4) p.horn(12, 10, 14, -19, 3.4, 1.4, tinted(color, 1.2)).box(13, 5, 9, 2.4, color).disc(-13, 4, 7, tinted(color, 0.95));
  if (look === 5) {
    // A bow held out in front, with an arrow on it.
    p.high(5).horn(-9, -3, -3, -13, 4, 2.6, color).horn(9, -2, 1, -9, 4, 2.6, color).rod([-16, -9, -9, -15, 0, -17, 9, -15, 16, -9], 2.4, tinted(color, 1.2)).high(0);
    p.line([-16, -9, 0, -7, 16, -9], 0.7, tinted(color, 0.6)).line([0, -4, 0, -21], 1.3, tinted(color, 1.3));
  }
  if (look === 6) p.high(5).horn(10, -1, 13, -9, 4, 2.6, color).rod([14, 11, 13, -17], 2.6, tinted(color, 1.2)).ball(13, -17, 4, tinted(color, 1.3)).horn(-10, -1, -12, -10, 4, 2.4, color);
  if (look === 5 || look === 6) overgrown(p, look);
  if (look === 3) around(6, (a) => p.ball(Math.cos(a) * 5, Math.sin(a) * 5, 1.4, "#ffe28a")), p.rod([13, -14, 13, 14], 3, tinted(color, 1.2)).ball(13, -14, 3.6, "#d6404c");
  p.high(0);
};

export const STONES: Record<string, Drawing> = {
  // A standing stone, as old as the hills, with moss and a carved sign.
  menhir: { reach: 40, draw: (p, look) => {
    p.glow(0, 2, 30, "#24301a", 0.4).high(13).rock(0, 0, 19, ["#8d8a80", "#7d8078", "#9a9384"][look % 3], look + 3, 0.78).high(0);
    rune(p, -3, -1, 6, see("#3a3730", 0.7), look);
    p.high(1).leaves(9, 8, 6, C.MOSS, look + 4).leaves(-12, 6, 4, C.MOSS, look + 5).high(0);
  } },
  // A hole that somebody dug between strings, with old bones in it that belong to more than one animal.
  bonePit: { reach: 50, draw: (p) => {
    p.of("ground").high(0).blob(0, 0, 42, 35, "#8a7356", 5, 0.16, 0.1).of();
    p.blob(0, 0, 33, 27, "#4a3a28", 8, 0.14, 0.35).blob(1, 2, 28, 22, "#33271a", 9, 0.14, 0.1);
    for (let i = 0; i < 5; i++) for (const s of [-1, 1]) p.high(4).horn(-16 + i * 8, 0, -18 + i * 8, s * (17 - Math.abs(i - 2) * 2), 3.4, 1.3, C.BONE, s * -4);
    p.high(3).rod([-22, 0, 22, 0], 3.4, C.BONE).high(5).oval(26, -7, 8, 6.5, C.BONE).high(0);
    for (const y of [-10, -5]) p.disc(28, y, 1.8, "#2b2016");
    p.high(2).rod([-27, 12, -14, 17], 3, C.BONE);
    for (const [x, y] of [[-27, 11], [-28, 13.5], [-13, 16], [-14, 18.5]]) p.ball(x, y, 2.1, C.BONE);
    p.high(0);
    for (const [x1, y1, x2, y2] of [[-40, -26, 40, -29], [-41, 27, 39, 28], [-37, -31, -39, 31], [36, -33, 37, 31]]) p.line([x1, y1, x2, y2], 0.8, "#e8dcc0");
    for (const [x, y] of [[-38, -26], [36, -29], [-39, 27], [37, 28]]) p.high(3).ball(x, y, 2.4, C.DARK_WOOD).high(0);
  } },
  // A black rock, struck by lightning again and again, with a rod of iron in it and copper wire around that.
  ironRod: { reach: 42, draw: (p) => {
    p.glow(0, 3, 36, "#14181d", 0.55).high(6).rock(-14, 9, 11, "#4a525d", 21).rock(15, 6, 9, "#454c56", 33).high(12).rock(0, 0, 22, "#39414c", 12, 0.92).high(0);
    for (const [a, far] of [[0.4, 19], [2.1, 17], [3.7, 20], [5.2, 18]] as const) p.line([0, 0, Math.cos(a + 0.2) * far * 0.5, Math.sin(a + 0.2) * far * 0.5, Math.cos(a) * far, Math.sin(a) * far], 1.4, "#c9a24a");
    p.high(4).ball(0, 0, 9, "#6c7683").high(0);
    for (const r of [6.6, 4.6]) {
      p.ctx.beginPath();
      p.ctx.arc(0, 0, r, 0, Math.PI * 2);
      p.ctx.lineWidth = 1.2;
      p.ctx.strokeStyle = "#c77a45";
      p.ctx.stroke();
    }
    p.high(10).ball(0, 0, 3.6, "#dfe6ec").high(0);
  } },
  // Under the ice, seen through it: a part of a ring of bronze, too big to see all of it, with signs nobody can read.
  timeRing: { reach: 130, draw: (p) => {
    p.glow(0, 0, 120, "#0d2b3f", 0.35);
    p.faint(0.6, () => {
      const { ctx } = p;
      for (const [r, w, color] of [[100, 15, "#4d3a18"], [100, 10, "#a07a35"], [84, 2.5, "#8a6a35"]] as const) {
        for (const [from, to] of [[0.5, 2.2], [2.5, 3.5], [3.75, 5.6]] as const) {
          ctx.beginPath();
          ctx.arc(0, 0, r, from, to);
          ctx.lineWidth = w;
          ctx.lineCap = "butt";
          ctx.strokeStyle = color;
          ctx.stroke();
        }
      }
      around(24, (a, i) => {
        if (i % 5 === 4 || a < 0.5 || a > 5.6) return;
        const [x, y] = [Math.cos(a), Math.sin(a)];
        p.line([x * 96, y * 96, x * 100 - y * 3, y * 100 + x * 3, x * 104, y * 104], 1.5, i % 3 ? "#e8c878" : "#8ff0ff");
      });
    });
    for (const [x1, y1, x2, y2] of [[-90, -40, -30, -96], [-104, 20, -72, 66], [20, 88, 64, 60]]) p.line([x1, y1, (x1 + x2) / 2 + 7, (y1 + y2) / 2 - 5, x2, y2], 1.1, see("#ffffff", 0.55));
  } },
  // Two standing stones with a third across them.
  trilithon: { reach: 58, draw: (p, look) => {
    for (const x of [-26, 26]) p.high(6).rock(x, 0, 16, "#85827a", x + 60);
    p.of("rock").high(15).poly([-42, -10, -20, -13, 18, -11, 42, -12, 43, 9, 16, 12, -18, 10, -43, 11], "#9a958a", 0.22).of().high(0);
    for (const [x1, y1, x2, y2] of [[-30, -4, -12, 2], [8, -7, 24, -2], [-4, 6, 12, 4]]) p.line([x1, y1, x2, y2], 0.9, see("#3a3730", 0.5));
    p.high(1).leaves(-34, 3, 7, C.MOSS, look + 3).leaves(30, -5, 6, C.MOSS, look + 6).leaves(2, 7, 5, C.MOSS, look + 8).high(0);
  } },
  // A flat stone for offerings. 0 grey with herbs, 1 obsidian with fire.
  slab: { reach: 58, draw: (p, look) => {
    const color = look === 1 ? C.OBSIDIAN : C.STONE;
    p.of(look === 1 ? "obsidian" : "rock").high(5).blob(0, 0, 46, 28, tinted(color, 0.7), 5, 0.06).high(5).blob(-1, -1, 38, 21, color, 6, 0.06, 0.16).of().high(0);
    if (look === 1) {
      p.glow(0, 0, 30, "#ff5a1f", 0.6);
      const star = [...Array(6)].flatMap((_, i) => [Math.cos((i * 4 * Math.PI) / 5 - Math.PI / 2) * 14, Math.sin((i * 4 * Math.PI) / 5 - Math.PI / 2) * 14]);
      for (let i = 0; i < 10; i += 2) p.line(star.slice(i, i + 4), 1.8, "#ff8a3c");
      for (const s of [-1, 1]) p.high(3).ball(s * 28, 0, 4, C.BONE).high(0).disc(s * 28, 1, 1, C.DARK);
    } else {
      p.line([-20, -4, -4, 3, 12, -6, 24, 2], 1.2, see("#39352d", 0.6)).disc(0, 0, 7.5, "#5e5a51").disc(0, 0, 5.5, "#7d2f26").high(2).leaves(-22, 4, 5, "#5b9440", 3).leaves(20, -5, 4.5, "#8a6fd8", 4).high(0);
    }
  } },
  // A pillar from above: square foot, round shaft. 0 stone, 1 marble, 2 snow, 3 obsidian, 4 gold.
  column: { reach: 34, draw: (p, look) => {
    const color = [C.STONE, C.MARBLE, "#a8adb3", "#43385a", "#c79a3a"][look % 5];
    p.of("rock").high(3).box(0, 0, 32, 32, tinted(color, 0.72)).high(11).disc(0, 0, 13.5, tinted(color, 0.95), 0.32).high(0).disc(0, 0, 10.5, tinted(color, 1.1), 0.2);
    around(10, (a) => p.line([Math.cos(a) * 10.5, Math.sin(a) * 10.5, Math.cos(a) * 13.5, Math.sin(a) * 13.5], 1.2, see("#1f1a16", 0.45)));
    if (look === 2) p.of("snow").blob(-2, -2, 9, 8, C.SNOW, 4, 0.16);
    if (look === 3) rune(p, 0, 0, 5.5, "#c47bff", 2);
    if (look === 4) rune(p, 0, 0, 5.5, "#7a4d12", 4);
  } },
  // A broken pillar: the stump and the drums that rolled away.
  fallenColumn: { reach: 72, draw: (p, look) => {
    const color = [C.STONE, C.MARBLE, "#a8adb3", "#43385a"][look % 4];
    p.of("rock").high(3).box(-44, 0, 32, 32, tinted(color, 0.72)).high(4).blob(-44, 0, 13, 13, color, 5, 0.12).high(0);
    for (const [x, y, a] of [[-14, 2, 0.05], [14, -3, -0.12], [44, 6, 0.3]]) p.part(x, y, a, 1, () => {
      p.high(5).box(0, 0, 25, 25, color, 0, 0.4).high(0);
      for (const k of [-8, -3, 3, 8]) p.line([-12, k, 12, k], 1, see("#1f1a16", 0.35));
      p.oval(12.5, 0, 3.6, 12.5, tinted(color, 1.12));
    });
    p.high(2).rock(2, 20, 6, color, 8).rock(28, 18, 4.5, color, 9);
    if (look === 0) p.leaves(-52, 12, 7, C.MOSS, 3);
    p.high(0);
  } },
  statue: { reach: 44, draw: statue },
  // The same warrior in pieces on the ground.
  fallenStatue: { reach: 66, draw: (p) => {
    p.of("rock").high(4).box(-38, 0, 38, 40, tinted(C.STONE, 0.72)).high(3).box(-38, 0, 30, 32, C.STONE).high(5);
    p.horn(-32, -5, -10, -9, 8, 7, C.STONE).horn(-32, 6, -12, 10, 8, 7, C.STONE);
    p.smooth([-8, -14, 14, -16, 26, -9, 26, 10, 12, 16, -8, 13], tinted(C.STONE, 1.08), 0.3).horn(18, 13, 34, 25, 7, 5, C.STONE).ball(44, 3, 10, tinted(C.STONE, 1.1)).high(0);
    p.disc(47, 0, 1.4, C.DARK).disc(47, 6, 1.4, C.DARK).high(3).horn(22, -20, 58, -28, 5, 1.6, tinted(C.STONE, 1.2)).leaves(0, 6, 7, C.MOSS, 4).leaves(-46, -12, 6, C.MOSS, 5).high(0);
  } },
  // A slanting stone with worn letters, half under the moss (see inscriptions.ts in shared).
  oldPlaque: { reach: 26, draw: (p) => {
    p.of("rock").high(2).box(0, 1, 32, 17, tinted(C.STONE, 0.7)).high(4).poly([-14, -6, 6, -6.6, 9, -4.6, 14, -5, 14, 6, -14, 6], tinted(C.STONE, 1.08), 0.2).of().high(0);
    for (const [y, words] of [[-2.8, [-10, -6, -4, 1]], [0.4, [-9, -3, 0, 3, 5, 9]], [3.4, [-10, -8, -5, 2]]] as const) for (let i = 0; i < words.length; i += 2) p.line([words[i], y, words[i + 1], y], 1, see("#2f2b24", 0.6));
    p.high(1).leaves(12, 6, 4.6, C.MOSS, 3).leaves(-14, -5, 3.4, C.MOSS, 6).leaves(8, 8, 3, C.LEAF, 7).high(0);
  } },
  // Broken blocks. 0 grey, 1 burnt, 2 snow, 3 yellow sandstone.
  rubble: { reach: 40, draw: (p, look) => {
    const color = [C.STONE, "#4c4541", "#a8adb3", "#b9a67e"][look % 4];
    const random = randomOf(look + 60);
    p.glow(0, 0, 34, "#201a14", 0.35).of("rock");
    for (let i = 0; i < 13; i++) {
      const [a, far] = [random() * 7, Math.sqrt(random()) * 25];
      const [x, y, r] = [Math.cos(a) * far, Math.sin(a) * far * 0.8, 4 + random() * 6];
      i % 3 ? p.high(3).rock(x, y, r, tinted(color, 0.85 + random() * 0.3), i) : p.high(4).box(x, y, r * 2.3, r * 1.6, tinted(color, 0.9 + random() * 0.25), random() * 3);
      if (look === 2 && i % 2) p.of("snow").high(0).blob(x - 1, y - 1, r * 0.6, r * 0.5, C.SNOW, i).of("rock");
    }
    p.high(0);
  } },
  // An upright stone from above, with a mound of earth before it. 0 plain, 1 a cross, 2 broken: its top lies on the grave, 3 with flowers.
  gravestone: { reach: 38, draw: (p, look) => {
    p.of("ground").high(2).blob(0, 13, 11, 18, "#7a6236", look + 4, 0.08).of().high(0).dots(0, 13, 9, 14, 1, ["#7f8f4a", "#54452f"], look);
    const color = ["#a19c93", "#8f8b86", "#97907f", "#b3aea3"][look % 4];
    p.of("rock").high(2).box(0, -9, 29, 11, tinted(color, 0.72)).high(9);
    if (look === 1) p.box(0, -9, 21, 5.4, color).high(2).box(0, -9, 7.5, 6.6, tinted(color, 1.15));
    else if (look === 2) p.poly([-12, -12, -5, -11.4, 1, -12.4, 5, -11, 3, -9, 6, -6.4, -3, -6, -12, -6.4], tinted(color, 0.92)).high(3).smooth([-6, 4, 3, 2, 11, 6, 10, 15, 2, 17, -5, 12], color, 0.24);
    else p.box(0, -9, 24, 6.4, color).high(0).line([-11, -10.4, 11, -10.4], 1.2, tinted(color, 1.35));
    p.of().high(1).leaves(-11, -6, 4.2, C.MOSS, look + 2).high(0);
    if (look === 3) for (const [x, c] of [[-4, C.RED], [0, "#f1e8d4"], [4, "#e0b13c"]] as const) p.ball(x, 6, 2, c);
  } },
  openGrave: { reach: 44, draw: (p) => {
    p.of("ground").high(3).blob(24, 4, 13, 22, "#7a6236", 5, 0.16).high(0).box(-4, 0, 27, 46, "#54402a").of().box(-4, 0, 22, 41, "#120d09").box(-3, 3, 13, 30, "#3d2a1a").line([-3, -8, -3, 14], 1.4, C.BONE).ball(-3, -10, 3.6, C.BONE);
    p.high(4).rod([26, 22, 20, -16], 2.6, C.PALE_WOOD).poly([21, 20, 30, 20, 28, 31, 23, 31], C.STEEL).high(0);
  } },
  cairn: { reach: 34, draw: (p, look) => {
    for (const [r, n, size] of [[16, 9, 8], [8, 5, 8], [0, 1, 8]]) around(n, (a, i) => p.high(4).rock(Math.cos(a) * r, Math.sin(a) * r, size, ["#8f887b", "#a39b8c", "#7b756a"][i % 3], i + r + look), r);
    p.high(0);
  } },
  // A basin of white marble with the moon in its water, and runes in its rim.
  moonBasin: { reach: 100, draw: (p) => {
    p.glow(0, 0, 98, "#9fd6ff", 0.45).of("rock").high(5).disc(0, 0, 66, "#a9aeb6").high(3).disc(0, 0, 60, "#c9cdd2", 0.2).of().high(0);
    around(16, (a) => p.line([Math.cos(a) * 46, Math.sin(a) * 46, Math.cos(a) * 66, Math.sin(a) * 66], 1, see("#59616d", 0.6)));
    around(16, (a, i) => p.part(Math.cos(a) * 53, Math.sin(a) * 53, a + Math.PI / 2, 1, () => rune(p, 0, 0, 5, "#59c8ff", i)), Math.PI / 16);
    p.disc(0, 0, 46, "#5b6673").pool(blobPoints(0, 0, 42, 42, 1, 0), "water").glow(0, 0, 43, "#0e2f66", 0.55);
    // The moon in the water.
    p.faint(0.85, () => { p.disc(-4, -4, 14, "#fff9dd", 0.05); for (const [x, y, r] of [[-9, -6, 3], [0, 1, 2.4], [-3, -11, 1.8]]) p.disc(x, y, r, "#e8dfb8", 0.05); }).glow(-4, -4, 32, "#fffbe0", 0.55);
  } },
  // A small stone with a glowing sign. 0 blue, 1 green, 2 purple, 3 orange, 4 white.
  runestone: { reach: 34, draw: (p, look) => {
    const light = ["#66ccff", "#9dff7a", "#c77bff", "#ff9a3c", "#ffffff"][look % 5];
    p.glow(0, 0, 32, light, 0.4).high(9).rock(0, 0, 13, look === 3 ? "#4a4043" : C.STONE, look + 9, 0.85).high(0);
    rune(p, -1, -1, 6, light, look + 1);
  } },
  // Great weathered rocks. Who looks for it sees a sleeping face in the hollows and cracks: they are at two heights, and none is like another.
  stoneFace: { reach: 100, draw: (p, look) => {
    const color = look === 1 ? "#87837a" : C.STONE;
    const at = (points: number[]) => (look === 1 ? points.map((v, i) => (i % 2 ? v * 0.94 : -v)) : points);
    const [dark, light] = [tinted(color, 0.4), tinted(color, 1.3)];
    /** Worn into the rock, without an edge. */
    const worn = (x: number, y: number, r: number, wide: number, turn: number, alpha: number, shade = dark) =>
      p.part(look === 1 ? -x : x, y, look === 1 ? -turn : turn, 1, () => { p.ctx.scale(wide, 1); p.glow(0, 0, r, shade, alpha); });
    p.glow(0, 0, 92, "#2d331c", 0.4).of("rock").high(7).rock(look === 1 ? 52 : -52, 30, 22, color, 5).rock(look === 1 ? -50 : 50, 38, 15, color, 8);
    p.high(12).smooth(at([-56, 4, -60, -22, -38, -46, -8, -53, 26, -58, 56, -36, 64, -6, 56, 24, 34, 34, 22, 52, -10, 55, -30, 42, -50, 34]), color, 0.34).of().high(0);
    p.within(at([-52, 2, -53, -20, -34, -41, -8, -47, 24, -51, 50, -33, 57, -6, 50, 20, 30, 30, 18, 46, -10, 48, -28, 37, -46, 29]), () => {
      worn(-23, -10, 15, 1.7, 0.22, 0.95), worn(-19, -8, 9, 1.6, 0.3, 0.8);
      worn(29, -21, 11, 1.8, -0.34, 0.8);
      worn(1, -2, 20, 0.62, 0.28, 0.5, light), worn(9, 9, 10, 1.3, 0.1, 0.6);
      worn(4, 27, 9, 3, -0.16, 0.7), worn(-4, 38, 10, 2.4, -0.1, 0.4, light);
      worn(36, 4, 14, 1, 0, 0.35), worn(-38, 14, 13, 1, 0, 0.35), worn(-8, -36, 18, 1.9, -0.1, 0.35, light);
    });
    const crack = (points: number[], width: number) => p.line(at(points), width, dark).line(at(points).map((v) => v + 1), width * 0.5, light);
    crack([-20, 30, -8, 28, 2, 29, 9, 25, 22, 24], 1.5), crack([22, 24, 30, 14, 28, 2, 38, -8, 52, -10], 1.2), crack([-52, -14, -42, -18, -36, -30, -22, -35, -14, -48], 1.4), crack([-6, 48, -10, 40, -4, 33], 1);
    p.high(2);
    for (const [x, y, r, c] of [[44, -40, 13, C.MOSS], [55, -26, 8, "#7d9a45"], [-46, 26, 10, C.MOSS], [-6, -48, 7, "#7d9a45"], [20, 44, 6, C.MOSS], [38, -27, 3.6, "#7d9a45"]] as const) p.leaves(look === 1 ? -x : x, y, r, c, Math.abs(x) + 80);
    p.high(0);
  } },
  // A hand of the volcano that rises out of the ground, with lava in its cracks.
  stoneHand: { reach: 60, draw: (p) => {
    const color = "#4d4140";
    p.of("rock").high(9).smooth([-26, -20, 0, -25, 16, -18, 20, 6, 12, 23, -14, 24, -30, 10], color, 0.28);
    for (const [y1, x2, y2] of [[-17, 40, -22], [-7, 47, -7], [4, 46, 7], [14, 38, 20]]) p.high(7).horn(10, y1, x2, y2, 12, 9, tinted(color, 1.1), 2);
    p.horn(-12, 18, 10, 37, 13, 9, tinted(color, 1.05), -4).high(0).of();
    p.line([-20, -8, -6, -2, 4, -12, 16, -6], 2.4, "#ff6a1c").line([-12, 12, 2, 8, 10, 14], 2, "#ffa13a");
  } },
  // The head of the colossus: eyes and mouth of lava.
  lavaFace: { reach: 116, draw: (p) => {
    p.glow(0, 0, 112, "#ff4a12", 0.4).of("rock").high(12).poly([-60, -40, -34, -62, 6, -66, 44, -56, 68, -24, 66, 18, 44, 50, 8, 66, -34, 58, -62, 28, -70, -6], "#3f3535", 0.35).high(5);
    p.poly([-46, -34, -10, -40, -4, -24, -14, -18, -44, -14], "#5a4b49").poly([46, -34, 10, -40, 4, -24, 14, -18, 44, -14], "#5a4b49").poly([-8, -24, 8, -24, 13, 14, 0, 20, -13, 14], "#66544f", 0.3).poly([-34, 42, 0, 47, 34, 42, 24, 58, 0, 62, -24, 57], "#5a4b49").of().high(0);
    for (const s of [-1, 1]) p.glow(s * 26, -8, 22, "#ffb347", 0.9).poly([s * 12, -11, s * 40, -13, s * 36, -3, s * 16, -2], "#ffd15a", 0.1);
    p.glow(0, 33, 30, "#ff7a1c", 0.8).poly([-30, 27, -12, 32, 0, 29, 12, 32, 30, 27, 22, 40, 0, 43, -22, 40], "#ffb03a", 0.1);
    for (const c of [[-58, 10, -42, 6, -36, 18, -26, 14], [50, -40, 40, -44, 34, -54], [-30, -58, -24, -46, -10, -50], [60, 12, 46, 14, 40, 26, 46, 38], [-8, 66, -4, 54, 4, 60]]) p.line(c, 2.8, "#ff6a1c").line(c, 1.1, "#ffd36a");
  } },
  // A chair for a king, its back at the top. 0 gold, 1 ice for a giant, 2 roots of the forest.
  throne: { reach: 100, draw: (p, look) => {
    if (look === 1) {
      // A seat that is worn out of the ice of the icefall itself: high at the back, two low arms, and a hide on it.
      p.of("iceBlocks").high(12).smooth([-52, -34, -40, -56, -14, -64, 14, -60, 42, -58, 56, -36, 50, -10, 54, 16, 44, 40, 26, 44, 20, 30, -20, 31, -27, 46, -46, 38, -52, 14, -49, -10], "#a9cbd9", 0.24);
      p.of("ice").high(0).smooth([-29, -24, -14, -31, 12, -30, 29, -23, 28, 6, 24, 38, 0, 43, -23, 38, -28, 8], C.ICE, 0.08).of();
      // The back throws its shadow on the seat.
      p.faint(0.5, () => p.smooth([-29, -24, -14, -31, 12, -30, 29, -23, 24, -15, 4, -19, -14, -17, -27, -10], "#3f7d9b", 0));
      for (const [x, y, r] of [[-40, -50, 13], [-18, -56, 16], [8, -54, 18], [34, -50, 14], [49, -34, 10], [-50, -32, 9]]) {
        const [out, top]: number[][] = [[], []];
        around(6, (a) => { out.push(x + Math.cos(a) * r, y + Math.sin(a) * r * 0.9); top.push(x + Math.cos(a) * r * 0.45 - 1.5, y + Math.sin(a) * r * 0.4 - 1.5); }, x);
        p.high(8).poly(out, "#8fc0d6", 0.35).high(0);
        for (let i = 0; i < 12; i += 2) p.line([out[i], out[i + 1], top[i], top[i + 1]], 0.9, see("#ffffff", 0.7));
        p.poly(top, "#e3f3f9", 0.1);
      }
      p.high(3).smooth([-20, -10, -8, -14, 8, -14, 20, -9, 17, 8, 24, 26, 12, 30, 0, 26, -12, 31, -24, 25, -17, 8], "#7a5f45", 0.18).high(0).dots(0, 8, 17, 70, 0.9, ["#9a7c5c", "#5c4632"], 3);
      return;
    }
    if (look === 2) {
      p.glow(0, 0, 92, "#7fd06a", 0.35);
      around(13, (a, i) => p.high(5).horn(Math.cos(a) * 24, Math.sin(a) * 22, Math.cos(a) * (52 + (i % 4) * 9), Math.sin(a) * (48 + (i % 4) * 8), 12, 2.4, i % 2 ? "#6b5132" : "#54402a", i % 2 ? 9 : -9));
      p.high(9).blob(0, 0, 40, 36, "#5f4a2e", 5, 0.1).high(3).blob(0, 6, 27, 25, C.MOSS, 6, 0.1).high(8);
      for (const s of [-1, 1]) p.horn(s * 26, -12, s * 34, 30, 13, 8, "#7a5d3a", s * -6).horn(s * 14, -26, s * 30, -62, 9, 1.6, "#7a5d3a", s * 9).horn(s * 22, -44, s * 42, -50, 5, 1, "#7a5d3a");
      p.smooth([-32, -20, -20, -40, 0, -46, 20, -40, 32, -20, 0, -14], "#6b5132", 0.3).high(2).leaves(-24, -30, 11, "#6fae4c", 3).leaves(24, -30, 11, "#5b9440", 4).leaves(0, -40, 10, "#8cc152", 5).high(0);
      for (const [x, y, c] of [[-14, 4, "#f5f0e8"], [12, 16, "#f7d154"], [4, 0, "#e8a0c8"], [-6, 20, "#f5f0e8"], [-30, -34, "#e8a0c8"], [28, -26, "#f7d154"]] as const) around(5, (a) => p.ball(x + Math.cos(a) * 2.4, y + Math.sin(a) * 2.4, 1.7, c)), p.ball(x, y, 1.3, "#d18f1d");
      return;
    }
    // Two steps of stone, and on them the chair from above: a cushion between two arms, and behind it the top of the high back.
    p.of("masonry").high(4).box(0, 6, 116, 92, "#7d776c", 0, 0.1).high(4).box(0, 2, 96, 74, "#9a9488", 0, 0.1).of();
    p.high(6).box(0, 2, 62, 54, "#a87a22", 0, 0.15).high(0).box(0, 5, 40, 42, "#8f2f2f", 0, 0.12).high(2).smooth([-18, -13, 0, -15, 18, -13, 19, 5, 18, 23, 0, 25, -18, 23, -19, 5], "#b23a3a", 0.22).high(0);
    p.line([-15, -10, 0, 5, 15, 20], 0.8, see("#6d1f22", 0.7)).line([15, -10, 0, 5, -15, 20], 0.8, see("#6d1f22", 0.7)).ball(0, 5, 2, C.GOLD);
    for (const s of [-1, 1]) p.high(5).box(s * 27, 5, 11, 48, C.GOLD, 0, 0.25).high(0).box(s * 27, 4, 5.5, 36, "#8f2f2f", 0, 0.15).high(4).ball(s * 27, 29, 7, "#e6b944").high(0);
    // The top of the back: as narrow as it is thick, with a knob on both ends and a stone in the middle.
    p.high(14).box(0, -27, 70, 11, C.GOLD, 0, 0.3).high(0).line([-31, -27, 31, -27], 1.4, tinted(C.GOLD, 0.6));
    for (const s of [-1, 1]) p.high(14).ball(s * 35, -27, 7.5, "#e6b944").high(0).ball(s * 17, -27, 2.6, "#4ab0d2");
    p.ball(0, -27, 4.4, "#d6404c");
  } },
  // Steps up to a floor. 0 stone, 1 obsidian with glowing seams, 2 ice, 3 marble.
  dais: { reach: 100, draw: (p, look) => {
    const color = [C.STONE, C.OBSIDIAN, C.ICE, "#cfcbbf"][look % 4];
    [88, 74, 60].forEach((r, i) => {
      const points: number[] = [];
      around(8, (a) => points.push(Math.cos(a) * r, Math.sin(a) * r), Math.PI / 8);
      p.of(look === 1 ? "obsidian" : look === 2 ? "ice" : "rock").high(4).poly(points, tinted(color, 0.78 + i * 0.13), 0.18).of().high(0);
    });
    around(8, (a) => p.line([Math.cos(a) * 20, Math.sin(a) * 20, Math.cos(a) * 58, Math.sin(a) * 58], 1.3, look === 1 ? "#b34dff" : see("#2a241c", 0.45)));
    circleLine(p, 38, 1.4, look === 1 ? "#d38bff" : see("#2a241c", 0.45));
  } },
  // A pattern in the paving. 0 compass, 1 a sun.
  rosette: { reach: 124, draw: (p, look) => {
    p.of("rock").high(0).disc(0, 0, 120, "#756f64", 0.06).disc(0, 0, 113, "#a39c8f", 0.06).disc(0, 0, 92, "#7d776c", 0.06).disc(0, 0, 87, "#aaa396", 0.06);
    around(24, (a) => p.line([Math.cos(a) * 92, Math.sin(a) * 92, Math.cos(a) * 113, Math.sin(a) * 113], 1.2, see("#3f382c", 0.6)));
    around(8, (a, i) => {
      const r = i % 2 ? 62 : 85;
      for (const s of [-1, 1]) p.poly([0, 0, Math.cos(a + (s * Math.PI) / 8) * 30, Math.sin(a + (s * Math.PI) / 8) * 30, Math.cos(a) * r, Math.sin(a) * r], s < 0 ? (look ? "#c98f3a" : "#a5604a") : (look ? "#a87126" : "#7d4537"), 0.05);
    });
  } },
  // The floor around an altar: slabs with runes in the color of its element (0 to 6, see ALTAR_GLOWS).
  altarFloor: { reach: 60, draw: (p, look) => {
    const [glow, stone] = ALTAR_GLOWS[look % ALTAR_GLOWS.length];
    p.glow(0, 0, 60, glow, 0.35).of("rock").high(2).disc(0, 0, 53, tinted(stone, 0.62), 0.08).high(0).disc(0, 0, 50, stone, 0.1);
    around(12, (a) => p.line([Math.cos(a) * 33, Math.sin(a) * 33, Math.cos(a) * 50, Math.sin(a) * 50], 1.4, see("#1c1914", 0.55)));
    circleLine(p, 33, 4.4, see(glow, 0.45)), circleLine(p, 33, 1.8, glow), circleLine(p, 50, 1.4, see("#1c1914", 0.6));
    p.disc(0, 0, 30, tinted(stone, 0.82), 0.1).of();
    around(12, (a, i) => p.part(Math.cos(a) * 41.5, Math.sin(a) * 41.5, a + Math.PI / 2, 1, () => rune(p, 0, 0, 4.6, glow, i)), Math.PI / 12);
    around(4, (a) => p.part(Math.cos(a) * 24, Math.sin(a) * 24, a, 1, () => p.poly([-3, -5, 6, 0, -3, 5], glow, 0.2)));
  } },
  // A mark burnt into the floor of the arena.
  sigil: { reach: 124, draw: (p) => {
    p.glow(0, 0, 122, "#ff5a1c", 0.35).high(0);
    for (const [r, w] of [[112, 4], [94, 2.4], [40, 2.4]]) circleLine(p, r, w + 3, see("#ff4a10", 0.35)), circleLine(p, r, w, "#ff9c3a"), circleLine(p, r, w * 0.35, "#ffe6a0");
    const star = [...Array(8)].flatMap((_, i) => [Math.cos((i * 3 * Math.PI * 2) / 7 - Math.PI / 2) * 94, Math.sin((i * 3 * Math.PI * 2) / 7 - Math.PI / 2) * 94]);
    for (let i = 0; i < 14; i += 2) p.line(star.slice(i, i + 4), 5.5, see("#ff4a10", 0.35)).line(star.slice(i, i + 4), 2.4, "#ff9c3a");
    around(14, (a, i) => p.part(Math.cos(a) * 103, Math.sin(a) * 103, a + Math.PI / 2, 1, () => rune(p, 0, 0, 5.5, "#ffc15a", i)));
  } },
  // Coins, cups and stones in a heap. The look is how big: 0 small, 1 a hoard.
  gold: { reach: 74, draw: (p, look) => {
    const r = look === 1 ? 54 : 24;
    const random = randomOf(look + 4);
    p.glow(0, 0, r * 1.35, "#ffd65c", 0.4).high(5).blob(0, 0, r, r * 0.8, "#b8811f", look + 3, 0.16).high(3).blob(-1, -2, r * 0.7, r * 0.54, "#d59f2f", look + 4, 0.16).high(0);
    p.dots(0, 0, r * 0.86, r * 7, 1.7, ["#ffe486", "#f0c044", "#c98f22", "#fff3b8"], look + 2).high(2);
    for (let i = 0; i < r / 5; i++) {
      const [x, y] = [(random() - 0.5) * r * 1.4, (random() - 0.5) * r];
      if (i % 4 === 0) p.disc(x, y, 5, C.GOLD).disc(x, y, 3.2, "#7a5312");
      else if (i % 4 === 1) p.poly([x - 3, y, x, y - 3.4, x + 3, y, x, y + 3.4], ["#e0404f", "#46b8e0", "#57cf6b"][i % 3]);
      else if (i % 4 === 2) p.horn(x - 11, y - 3, x + 11, y + 4, 3.4, 1, C.STEEL).box(x - 7, y - 1.6, 2.4, 9, C.GOLD, 0.3);
      else p.ball(x, y, 2.6, "#f3ecd8");
    }
    p.high(0);
  } },
  // A great anvil on a block of stone, with glowing iron and a hammer that nobody can lift.
  giantAnvil: { reach: 100, draw: (p) => {
    p.high(4).rock(0, 0, 60, "#574b48", 4, 0.72).high(12).poly([-62, -6, -30, -20, 46, -20, 46, 20, -30, 20, -62, 6], "#6b737c", 0.35).high(0).box(8, 0, 66, 30, "#8b949d", 0, 0.25);
    p.glow(6, 2, 42, C.FIRE, 0.7).high(2).horn(-22, 4, 36, 0, 8, 6, "#ffb03a").high(0).line([-14, 3, 30, 0], 2.4, "#fff0b0");
    p.high(8).rod([22, 74, 40, 24], 8, C.WOOD).box(44, 14, 44, 24, "#4d545c", 0.35).high(0).box(44, 14, 34, 14, "#6b737c", 0.35);
  } },
  // Links of a heavy chain, 80 long.
  chain: { reach: 46, draw: (p) => {
    for (let i = 0; i < 8; i++) {
      p.high(2).ctx.beginPath();
      p.ctx.ellipse(-35 + i * 10, i % 2 ? 0.6 : -0.6, 6.4, i % 2 ? 1.6 : 4.2, 0, 0, Math.PI * 2);
      p.ctx.lineWidth = 2.4;
      p.ctx.strokeStyle = i % 2 ? "#767e87" : "#4c525a";
      p.ctx.stroke();
    }
    p.high(0);
  } },
  // A floating stone of black glass above its own light.
  darkCrystal: { reach: 60, draw: (p) => {
    p.glow(0, 0, 58, "#c03cff", 0.6);
    // Down on its point: six sides that go down from a small flat top.
    const [out, top]: number[][] = [[], []];
    around(6, (a) => { out.push(Math.cos(a) * 19, Math.sin(a) * 17); top.push(Math.cos(a) * 8 - 1, Math.sin(a) * 7 - 1); }, 0.3);
    p.high(16).poly(out, "#4a2673", 0.5).high(0);
    for (let i = 0; i < 6; i++) {
      const j = (i + 1) % 6;
      p.poly([out[i * 2], out[i * 2 + 1], out[j * 2], out[j * 2 + 1], top[j * 2], top[j * 2 + 1], top[i * 2], top[i * 2 + 1]], ["#3d1f60", "#55298a", "#7a42b8", "#a868e0", "#9355cc", "#5d2f8c"][i], 0.1);
    }
    p.poly(top, "#c99af0", 0.25);
  } },
};
