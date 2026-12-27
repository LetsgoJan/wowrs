import * as C from "./colors";
import type { Drawing } from "./built";
import { around, randomOf, see, tinted, type Pen } from "./pen";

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
const STATUE = [C.STONE, "#c9c5ba", "#7f8f6a", "#c9a95a", "#5c5766"];
/** 0 a warrior, 1 an angel, 2 a snake, 3 a king of gold, 4 dark. */
const statue = (p: Pen, look: number) => {
  const color = STATUE[look % STATUE.length];
  p.high(4).box(0, 0, 42, 42, tinted(color, 0.72)).high(3).box(0, 0, 34, 34, tinted(color, 0.9)).high(9);
  if (look === 2) {
    p.high(0);
    circleLine(p, 11.5, 9, tinted(color, 0.6)), circleLine(p, 11.5, 7, color), circleLine(p, 10.6, 2, tinted(color, 1.3));
    p.high(8).horn(-6, -8, 6, 9, 9, 8, tinted(color, 1.1), -6).smooth([2, 6, 10, 5, 14, 12, 8, 18, 1, 14], tinted(color, 1.25)).high(0).ball(7, 9, 1.3, C.RED).ball(10.5, 11, 1.3, C.RED);
    return;
  }
  if (look === 1) for (const s of [-1, 1]) p.smooth([s * 4, -2, s * 16, -13, s * 25, -5, s * 21, 6, s * 13, 6, s * 5, 5], tinted(color, 1.1), 0.3);
  p.oval(0, 1, 13, 8, color).high(5).ball(0, 0, 6, tinted(color, 1.12));
  if (look === 0 || look === 4) p.horn(12, 10, 14, -19, 3.4, 1.4, tinted(color, 1.2)).box(13, 5, 9, 2.4, color).disc(-13, 4, 7, tinted(color, 0.95));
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
  // Two standing stones with a third across them.
  trilithon: { reach: 58, draw: (p, look) => {
    for (const x of [-26, 26]) p.high(6).rock(x, 0, 16, "#85827a", x + 60);
    p.high(15).poly([-42, -10, -20, -13, 18, -11, 42, -12, 43, 9, 16, 12, -18, 10, -43, 11], "#a5a095", 0.22).high(0);
    for (const [x1, y1, x2, y2] of [[-30, -4, -12, 2], [8, -7, 24, -2], [-4, 6, 12, 4]]) p.line([x1, y1, x2, y2], 0.9, see("#3a3730", 0.5));
    p.high(1).leaves(-34, 3, 7, C.MOSS, look + 3).leaves(30, -5, 6, C.MOSS, look + 6).leaves(2, 7, 5, C.MOSS, look + 8).high(0);
  } },
  // A flat stone for offerings. 0 grey with herbs, 1 obsidian with fire.
  slab: { reach: 58, draw: (p, look) => {
    const color = look === 1 ? "#3b3149" : "#a09b8f";
    p.high(5).blob(0, 0, 46, 28, tinted(color, 0.7), 5, 0.06).high(5).blob(-1, -1, 38, 21, color, 6, 0.06, 0.16).high(0);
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
    p.high(3).box(0, 0, 32, 32, tinted(color, 0.72)).high(11).disc(0, 0, 13.5, tinted(color, 0.95), 0.32).high(0).disc(0, 0, 10.5, tinted(color, 1.1), 0.2);
    around(10, (a) => p.line([Math.cos(a) * 10.5, Math.sin(a) * 10.5, Math.cos(a) * 13.5, Math.sin(a) * 13.5], 1.2, see("#1f1a16", 0.45)));
    if (look === 2) p.blob(-2, -2, 9, 8, C.SNOW, 4, 0.16);
    if (look === 3) rune(p, 0, 0, 5.5, "#c47bff", 2);
    if (look === 4) rune(p, 0, 0, 5.5, "#7a4d12", 4);
  } },
  // A broken pillar: the stump and the drums that rolled away.
  fallenColumn: { reach: 72, draw: (p, look) => {
    const color = [C.STONE, C.MARBLE, "#a8adb3", "#43385a"][look % 4];
    p.high(3).box(-44, 0, 32, 32, tinted(color, 0.72)).high(4).blob(-44, 0, 13, 13, color, 5, 0.12).high(0);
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
    p.high(4).box(-38, 0, 38, 40, tinted(C.STONE, 0.72)).high(3).box(-38, 0, 30, 32, C.STONE).high(5);
    p.horn(-32, -5, -10, -9, 8, 7, C.STONE).horn(-32, 6, -12, 10, 8, 7, C.STONE);
    p.smooth([-8, -14, 14, -16, 26, -9, 26, 10, 12, 16, -8, 13], tinted(C.STONE, 1.08), 0.3).horn(18, 13, 34, 25, 7, 5, C.STONE).ball(44, 3, 10, tinted(C.STONE, 1.1)).high(0);
    p.disc(47, 0, 1.4, C.DARK).disc(47, 6, 1.4, C.DARK).high(3).horn(22, -20, 58, -28, 5, 1.6, tinted(C.STONE, 1.2)).leaves(0, 6, 7, C.MOSS, 4).leaves(-46, -12, 6, C.MOSS, 5).high(0);
  } },
  // Broken blocks. 0 grey, 1 burnt, 2 snow, 3 yellow sandstone.
  rubble: { reach: 40, draw: (p, look) => {
    const color = [C.STONE, "#4c4541", "#a8adb3", "#b9a67e"][look % 4];
    const random = randomOf(look + 60);
    p.glow(0, 0, 34, "#201a14", 0.35);
    for (let i = 0; i < 13; i++) {
      const [a, far] = [random() * 7, Math.sqrt(random()) * 25];
      const [x, y, r] = [Math.cos(a) * far, Math.sin(a) * far * 0.8, 4 + random() * 6];
      i % 3 ? p.high(3).rock(x, y, r, tinted(color, 0.85 + random() * 0.3), i) : p.high(4).box(x, y, r * 2.3, r * 1.6, tinted(color, 0.9 + random() * 0.25), random() * 3);
      if (look === 2 && i % 2) p.high(0).blob(x - 1, y - 1, r * 0.6, r * 0.5, C.SNOW, i);
    }
    p.high(0);
  } },
  // 0 round top, 1 cross, 2 broken, 3 flat with an angel wing. The dead lie below it.
  gravestone: { reach: 38, draw: (p, look) => {
    p.high(2).blob(0, 13, 11, 18, "#6a5a40", look + 4, 0.08).high(0).dots(0, 13, 9, 14, 1, ["#7f8f4a", "#54452f"], look);
    const color = ["#a19c93", "#8f8b86", "#97907f", "#b3aea3"][look % 4];
    p.high(7);
    if (look === 1) p.box(0, -12, 7, 24, color).box(0, -15, 19, 6.5, color);
    else if (look === 2) p.poly([-11, -4, -11, -14, -5, -18, -2, -12, 3, -15, 11, -9, 11, -4], color).high(3).poly([8, 6, 17, 4, 18, 12, 10, 13], color);
    else p.smooth([-12, -4, -12, -13, -8, -21, 0, -23, 8, -21, 12, -13, 12, -4, 12, -4, 0, -3, -12, -4], color, 0.24);
    p.high(0);
    if (look === 0 || look === 3) p.line([0, -18, 0, -8], 1.6, see("#38332c", 0.7)).line([-4, -14.5, 4, -14.5], 1.6, see("#38332c", 0.7));
    p.high(1).leaves(-9, -4, 4.4, C.MOSS, look + 2).high(0);
    if (look === 3) for (const [x, c] of [[-4, C.RED], [0, "#f1e8d4"], [4, "#e0b13c"]] as const) p.ball(x, 6, 2, c);
  } },
  openGrave: { reach: 44, draw: (p) => {
    p.high(3).blob(24, 4, 13, 22, "#6f5638", 5, 0.16).high(0).box(-4, 0, 27, 46, "#54402a").box(-4, 0, 22, 41, "#120d09").box(-3, 3, 13, 30, "#3d2a1a").line([-3, -8, -3, 14], 1.4, C.BONE).ball(-3, -10, 3.6, C.BONE);
    p.high(4).rod([26, 22, 20, -16], 2.6, C.PALE_WOOD).poly([21, 20, 30, 20, 28, 31, 23, 31], C.STEEL).high(0);
  } },
  cairn: { reach: 34, draw: (p, look) => {
    for (const [r, n, size] of [[16, 9, 8], [8, 5, 8], [0, 1, 8]]) around(n, (a, i) => p.high(4).rock(Math.cos(a) * r, Math.sin(a) * r, size, ["#8f887b", "#a39b8c", "#7b756a"][i % 3], i + r + look), r);
    p.high(0);
  } },
  // A basin of white marble with the moon in its water, and runes in its rim.
  moonBasin: { reach: 100, draw: (p) => {
    p.glow(0, 0, 98, "#9fd6ff", 0.45).high(5).disc(0, 0, 66, "#a9aeb6").high(3).disc(0, 0, 60, "#d5d9de", 0.2).high(0);
    around(16, (a) => p.line([Math.cos(a) * 46, Math.sin(a) * 46, Math.cos(a) * 66, Math.sin(a) * 66], 1, see("#59616d", 0.6)));
    around(16, (a, i) => p.part(Math.cos(a) * 53, Math.sin(a) * 53, a + Math.PI / 2, 1, () => rune(p, 0, 0, 5, "#59c8ff", i)), Math.PI / 16);
    p.disc(0, 0, 46, "#5b6673").disc(0, 0, 43.5, "#123f6e", 0.3).glow(0, 0, 43, "#58b4f0", 0.7).ball(-4, -4, 15, "#fff9dd").glow(-4, -4, 34, "#fffbe0", 0.6);
    for (const [x, y, r] of [[-9, -6, 3], [0, 1, 2.4], [-3, -11, 1.8]]) p.disc(x, y, r, "#e8dfb8");
    for (const [x, y, w] of [[-24, 18, 12], [20, 20, 14], [22, -22, 10], [-26, -20, 8]]) p.line([x - w, y, x, y - 2, x + w, y], 1.3, see("#dff3ff", 0.7));
  } },
  // A small stone with a glowing sign. 0 blue, 1 green, 2 purple, 3 orange, 4 white.
  runestone: { reach: 34, draw: (p, look) => {
    const light = ["#66ccff", "#9dff7a", "#c77bff", "#ff9a3c", "#ffffff"][look % 5];
    p.glow(0, 0, 32, light, 0.4).high(9).rock(0, 0, 13, look === 3 ? "#4a4043" : "#757a80", look + 9, 0.85).high(0);
    rune(p, -1, -1, 6, light, look + 1);
  } },
  // A giant of stone that sleeps under the grass: a face with closed eyes, half in the hill.
  stoneFace: { reach: 100, draw: (p, look) => {
    const color = look === 1 ? "#8c8a7b" : "#96907f";
    p.glow(0, 0, 96, "#2d331c", 0.5);
    p.high(12).smooth([-62, -26, -44, -50, -8, -57, 32, -52, 58, -28, 64, 4, 50, 36, 18, 54, -22, 54, -52, 36, -66, 6], color, 0.3).high(4);
    p.smooth([-40, -26, -22, -33, -5, -24, -8, -14, -26, -16, -42, -13], tinted(color, 1.12)).smooth([8, -24, 24, -33, 43, -25, 45, -12, 28, -16, 11, -14], tinted(color, 1.12));
    p.high(5).smooth([-7, -20, 7, -20, 10, 8, 15, 17, 0, 24, -14, 17, -9, 8], tinted(color, 1.18), 0.28).high(0);
    for (const s of [-1, 1]) p.line([s * 13, -6, s * 25, -1, s * 38, -7], 3, "#3b382f").line([s * 24, 9, s * 33, 17], 1.2, see("#3b382f", 0.5));
    p.line([-24, 33, -8, 37, 8, 37, 25, 32], 3.4, "#3b382f").high(2).smooth([-18, 40, 0, 43, 18, 40, 12, 47, -12, 47], tinted(color, 1.08)).high(0);
    p.line([-30, -48, -24, -38, -28, -34], 1.4, see("#3b382f", 0.7)).line([46, 12, 38, 20, 42, 30], 1.4, see("#3b382f", 0.7));
    p.high(3);
    for (const [x, y, r, c] of [[-48, -30, 17, C.MOSS], [-26, -48, 14, "#7d9a45"], [8, -52, 15, C.MOSS], [40, -40, 15, "#7d9a45"], [56, -10, 11, C.MOSS], [-58, 14, 13, C.MOSS], [-36, 44, 12, "#7d9a45"], [38, 42, 12, C.MOSS]] as const) p.leaves(x, y, r, c, x + 80);
    p.high(0);
  } },
  // A hand of stone that rises out of the ground. 0 mossy, 1 of the volcano.
  stoneHand: { reach: 60, draw: (p, look) => {
    const color = look === 1 ? "#4d4140" : "#918b7b";
    p.high(9).smooth([-26, -20, 0, -25, 16, -18, 20, 6, 12, 23, -14, 24, -30, 10], color, 0.28);
    for (const [y1, x2, y2] of [[-17, 40, -22], [-7, 47, -7], [4, 46, 7], [14, 38, 20]]) p.high(7).horn(10, y1, x2, y2, 12, 9, tinted(color, 1.1), 2);
    p.horn(-12, 18, 10, 37, 13, 9, tinted(color, 1.05), -4).high(0);
    if (look === 1) p.line([-20, -8, -6, -2, 4, -12, 16, -6], 2.4, "#ff6a1c").line([-12, 12, 2, 8, 10, 14], 2, "#ffa13a");
    else p.high(2).leaves(-16, -8, 10, C.MOSS, 4).leaves(4, 12, 7, C.MOSS, 6).high(0);
  } },
  // The head of the colossus: eyes and mouth of lava.
  lavaFace: { reach: 116, draw: (p) => {
    p.glow(0, 0, 112, "#ff4a12", 0.4).high(12).poly([-60, -40, -34, -62, 6, -66, 44, -56, 68, -24, 66, 18, 44, 50, 8, 66, -34, 58, -62, 28, -70, -6], "#3f3535", 0.35).high(5);
    p.poly([-46, -34, -10, -40, -4, -24, -14, -18, -44, -14], "#5a4b49").poly([46, -34, 10, -40, 4, -24, 14, -18, 44, -14], "#5a4b49").poly([-8, -24, 8, -24, 13, 14, 0, 20, -13, 14], "#66544f", 0.3).poly([-34, 42, 0, 47, 34, 42, 24, 58, 0, 62, -24, 57], "#5a4b49").high(0);
    for (const s of [-1, 1]) p.glow(s * 26, -8, 22, "#ffb347", 0.9).poly([s * 12, -11, s * 40, -13, s * 36, -3, s * 16, -2], "#ffd15a", 0.1);
    p.glow(0, 33, 30, "#ff7a1c", 0.8).poly([-30, 27, -12, 32, 0, 29, 12, 32, 30, 27, 22, 40, 0, 43, -22, 40], "#ffb03a", 0.1);
    for (const c of [[-58, 10, -42, 6, -36, 18, -26, 14], [50, -40, 40, -44, 34, -54], [-30, -58, -24, -46, -10, -50], [60, 12, 46, 14, 40, 26, 46, 38], [-8, 66, -4, 54, 4, 60]]) p.line(c, 2.8, "#ff6a1c").line(c, 1.1, "#ffd36a");
  } },
  // A chair for a king, its back at the top. 0 gold, 1 ice for a giant, 2 roots of the forest.
  throne: { reach: 100, draw: (p, look) => {
    if (look === 1) {
      p.glow(0, 0, 98, "#bfeaff", 0.6);
      around(13, (a, i) => p.high(9).horn(Math.cos(a) * 38, Math.sin(a) * 34 - 6, Math.cos(a) * (62 + (i % 3) * 9), Math.sin(a) * (58 + (i % 3) * 9) - 6, 17, 2, i % 2 ? "#8fcbe8" : "#c6ebfa"), Math.PI);
      p.high(8).box(0, 2, 96, 84, "#7db7d6").high(3).box(0, 12, 60, 58, "#d9f3fd").high(9).box(0, -36, 100, 20, "#a9dcf0");
      for (const s of [-1, 1]) p.box(s * 42, 8, 17, 66, "#a9dcf0").ball(s * 42, 40, 9, "#e9f9ff");
      p.high(0).box(0, 14, 46, 42, "#b98f63").dots(0, 14, 18, 50, 1.1, ["#d9b285", "#8f6a45"], 3).line([-28, -34, -10, -38, 12, -34], 2, see("#ffffff", 0.8)).line([-20, 0, -8, -6], 1.6, see("#ffffff", 0.8));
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
    p.high(3).box(0, 6, 116, 92, "#6d675f").high(3).box(0, 4, 98, 76, "#857e74").high(8).box(0, 0, 64, 56, "#a87a22").high(3).box(0, 7, 42, 40, "#a83232", 0, 0.25);
    p.high(10).poly([-36, -22, -36, -40, -26, -33, -16, -46, -8, -35, 0, -52, 8, -35, 16, -46, 26, -33, 36, -40, 36, -22], C.GOLD, 0.35);
    for (const s of [-1, 1]) p.high(6).box(s * 29, 5, 12, 46, C.GOLD).ball(s * 29, 28, 7, "#f0c651");
    p.high(0).ball(0, -34, 4.5, "#d6404c").ball(-16, -31, 3, "#4ab0d2").ball(16, -31, 3, "#4ab0d2");
  } },
  // Steps up to a floor. 0 stone, 1 obsidian with glowing seams, 2 ice, 3 marble.
  dais: { reach: 100, draw: (p, look) => {
    const color = ["#98917f", "#37304a", "#a9d3e6", "#cfcbbf"][look % 4];
    [88, 74, 60].forEach((r, i) => {
      const points: number[] = [];
      around(8, (a) => points.push(Math.cos(a) * r, Math.sin(a) * r), Math.PI / 8);
      p.high(4).poly(points, tinted(color, 0.78 + i * 0.13), 0.18).high(0);
    });
    around(8, (a) => p.line([Math.cos(a) * 20, Math.sin(a) * 20, Math.cos(a) * 58, Math.sin(a) * 58], 1.3, look === 1 ? "#b34dff" : see("#2a241c", 0.45)));
    circleLine(p, 38, 1.4, look === 1 ? "#d38bff" : see("#2a241c", 0.45));
  } },
  // A pattern in the paving. 0 compass, 1 a sun.
  rosette: { reach: 124, draw: (p, look) => {
    p.high(0).disc(0, 0, 120, "#847c6e", 0.06).disc(0, 0, 113, "#b1a893", 0.06).disc(0, 0, 92, "#8f8674", 0.06).disc(0, 0, 87, "#c1b8a2", 0.06);
    around(24, (a) => p.line([Math.cos(a) * 92, Math.sin(a) * 92, Math.cos(a) * 113, Math.sin(a) * 113], 1.2, see("#3f382c", 0.6)));
    around(8, (a, i) => {
      const r = i % 2 ? 62 : 85;
      for (const s of [-1, 1]) p.poly([0, 0, Math.cos(a + (s * Math.PI) / 8) * 30, Math.sin(a + (s * Math.PI) / 8) * 30, Math.cos(a) * r, Math.sin(a) * r], s < 0 ? (look ? "#c98f3a" : "#a5604a") : (look ? "#a87126" : "#7d4537"), 0.05);
    });
  } },
  // The floor around an altar: slabs with runes in the color of its element (0 to 6, see ALTAR_GLOWS).
  altarFloor: { reach: 60, draw: (p, look) => {
    const [glow, stone] = ALTAR_GLOWS[look % ALTAR_GLOWS.length];
    p.glow(0, 0, 60, glow, 0.35).high(2).disc(0, 0, 53, tinted(stone, 0.62), 0.08).high(0).disc(0, 0, 50, stone, 0.1);
    around(12, (a) => p.line([Math.cos(a) * 33, Math.sin(a) * 33, Math.cos(a) * 50, Math.sin(a) * 50], 1.4, see("#1c1914", 0.55)));
    circleLine(p, 33, 4.4, see(glow, 0.45)), circleLine(p, 33, 1.8, glow), circleLine(p, 50, 1.4, see("#1c1914", 0.6));
    p.disc(0, 0, 30, tinted(stone, 0.82), 0.1);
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
    p.glow(0, 0, 58, "#c03cff", 0.6).high(16).poly([0, -27, 13, -8, 11, 12, 0, 27, -11, 12, -13, -8], "#5d2f8c", 0.5).high(0).poly([0, -27, 3, -6, 0, 27, -11, 12, -13, -8], "#9a5ad8", 0.4).line([-7, -8, -1, -22], 1.8, see("#ffffff", 0.8));
  } },
};
