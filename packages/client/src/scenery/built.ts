import * as C from "./colors";
import { around, blobPoints, randomOf, see, tinted, type Pen } from "./pen";

/** A drawing: how far it reaches from its middle (world units, with its shadow), and how it is drawn. `look` picks a variant. */
export interface Drawing {
  reach: number;
  draw: (p: Pen, look: number) => void;
}

/** A ring of thatch or planks that goes up to a point: a round roof from above. */
export function roundRoof(p: Pen, r: number, color: string, seed: number, straws = 34): void {
  const random = randomOf(seed);
  p.high(9).disc(0, 0, r, tinted(color, 0.75)).high(0);
  for (const [out, light] of [[1, 0.86], [0.72, 1], [0.45, 1.12]] as const) {
    p.high(out < 1 ? 2 : 0).disc(0, 0, r * out, tinted(color, light), 0.32).high(0);
    around(Math.round(straws * (0.4 + out * 0.6)), (a) => {
      const [from, to] = [r * out * 0.55, r * out * (0.9 + random() * 0.14)];
      const b = a + (random() - 0.5) * 0.08;
      p.line([Math.cos(b) * from, Math.sin(b) * from, Math.cos(b) * to, Math.sin(b) * to], 1, see(random() < 0.5 ? tinted(color, 0.55) : tinted(color, 1.4), 0.6));
    });
  }
}
/** A roof with two sides and a ridge along x: the upper side is in the light. */
export function gableRoof(p: Pen, w: number, h: number, color: string, rows = 5, seed = 1): void {
  const random = randomOf(seed);
  p.high(10).box(0, 0, w, h, tinted(color, 0.7)).high(0);
  for (const side of [-1, 1]) {
    p.box(0, side * h * 0.25, w, h * 0.5, tinted(color, side < 0 ? 1.12 : 0.82), 0, 0.12);
    for (let i = 1; i < rows; i++) {
      const y = side * (h / 2) * (i / rows);
      p.line([-w / 2, y, w / 2, y], 0.7, see("#1c140e", 0.4));
      for (let x = -w / 2 + random() * 6; x < w / 2; x += 6 + random() * 3) p.line([x, y, x, y + side * (h / 2 / rows)], 0.5, see("#1c140e", 0.3));
    }
  }
  p.high(1.5).box(0, 0, w + 3, 3.4, tinted(color, 0.62)).high(0);
}
const barrelTop = (p: Pen, x: number, y: number, r: number, color = C.WOOD) => {
  p.high(5).disc(x, y, r, tinted(color, 0.72)).high(0);
  p.ctx.lineWidth = r * 0.2;
  p.ctx.strokeStyle = C.IRON;
  p.ctx.stroke();
  p.disc(x, y, r * 0.74, color);
  for (const k of [-0.36, 0, 0.36]) p.line([x - r * 0.62, y + k * r, x + r * 0.62, y + k * r], 0.5, see("#20130a", 0.55));
};
const wheel = (p: Pen, x: number, y: number, r = 9) => p.high(2).box(x, y, r * 2, 3.4, C.DARK_WOOD).high(0).line([x - r * 0.8, y, x + r * 0.8, y], 0.8, tinted(C.PALE_WOOD, 1));
const pole = (p: Pen, x: number, y: number, r: number, color = C.DARK_WOOD) => p.high(6).ball(x, y, r, color).high(0);
const TENTS = [C.CLOTH, "#b8543a", "#4c7d86", "#87589b", "#6f8f4a", "#8c6a45", "#b9c4cc", "#3d3a42"];
const FLAGS = [C.RED, C.BLUE, C.GOLD, C.PURPLE, "#2b2a2e", "#d9e4ea", "#3f7a45"];
/** A flag in the wind, from above: only its upper edge shows, in waves, with a shadow far below it. */
export const flag = (p: Pen, x: number, y: number, long: number, color: string) => {
  const wave = (t: number) => Math.sin(t * Math.PI * 2.3) * (0.8 + t * 3.4);
  const at = (t: number) => [x + long * t, y + wave(t)];
  const cloth = Array.from({ length: 13 }, (_, i) => at(i / 12)).flat();
  p.high(9).line(cloth, 4.6, tinted(color, 0.55)).high(0).line(cloth, 3.4, color);
  // The folds that turn to the light.
  for (const [from, to] of [[0.02, 0.18], [0.42, 0.6], [0.84, 0.98]]) p.line([...at(from), ...at((from + to) / 2), ...at(to)], 1.5, tinted(color, 1.5));
};
/** A campfire: a ring of stones, logs and embers. The flames move (see moving.ts). */
export const fireplace = (p: Pen, r: number) => {
  p.glow(0, 0, r * 2.1, "#1a1310", 0.7);
  around(10, (a, i) => p.high(2).rock(Math.cos(a) * r, Math.sin(a) * r, r * 0.27, C.DARK_STONE, i + 3));
  p.high(0).disc(0, 0, r * 0.72, "#2a1c16").glow(0, 0, r * 0.8, C.FIRE, 0.9);
  around(5, (a) => p.high(2).rod([Math.cos(a) * r * 0.15, Math.sin(a) * r * 0.15, Math.cos(a) * r * 0.75, Math.sin(a) * r * 0.75], r * 0.2, C.DARK_WOOD), 0.4);
  p.high(0);
};

export const BUILT = {
  // A red and white tower, seen from above: every ring is narrower and higher; a gallery and the lamp on top.
  lighthouse: { reach: 72, draw: (p) => {
    p.of("rock").high(4).disc(0, 0, 50, C.STONE).of();
    around(22, (a) => p.high(0).line([Math.cos(a) * 43, Math.sin(a) * 43, Math.cos(a) * 50, Math.sin(a) * 50], 0.8, see("#1c1814", 0.6)));
    p.high(14).disc(0, 0, 42, "#ece7dc", 0.26);
    ["#b43a2e", "#ece7dc", "#b43a2e"].forEach((color, i) => p.high(3).disc(-1.5 * (i + 1), -1.5 * (i + 1), 37 - i * 5, color, 0.3));
    p.high(7).disc(-5, -5, 23, "#4a4f57", 0.3);
    around(16, (a) => p.high(0).ball(-5 + Math.cos(a) * 21, -5 + Math.sin(a) * 21, 1.3, C.STEEL));
    p.high(5).disc(-6, -6, 14, "#c9d6da").high(0).glow(-6, -6, 15, "#ffe88a", 0.95).ball(-6, -6, 5.5, "#fff3bd");
    around(8, (a) => p.line([-6 + Math.cos(a) * 5, -6 + Math.sin(a) * 5, -6 + Math.cos(a) * 14, -6 + Math.sin(a) * 14], 1.2, "#3a3f46"));
  } },
  // A tower of stone with a balcony of planks and a wooden cap; the sails turn.
  windmill: { reach: 88, draw: (p) => {
    p.high(12).disc(0, 0, 60, "#7b5835");
    around(26, (a) => p.high(0).line([Math.cos(a) * 44, Math.sin(a) * 44, Math.cos(a) * 60, Math.sin(a) * 60], 0.9, see("#1c120a", 0.6)));
    around(13, (a) => p.high(3).ball(Math.cos(a) * 58, Math.sin(a) * 58, 2, C.PALE_WOOD));
    p.high(12).disc(0, 0, 45, "#ded6c4", 0.3).high(0);
    around(18, (a, i) => p.line([Math.cos(a) * 38, Math.sin(a) * 38, Math.cos(a + 0.16) * 38, Math.sin(a + 0.16) * 38], 1, see("#6d6352", i % 2 ? 0.7 : 0.4)));
    p.high(8);
    p.smooth([-34, -26, -10, -33, 22, -31, 38, -17, 40, 0, 38, 17, 22, 31, -10, 33, -34, 26, -42, 0], "#8f4a33", 0.28).high(0);
    for (let x = -32; x < 38; x += 7) p.line([x, -29 + Math.abs(x) * 0.22, x, 29 - Math.abs(x) * 0.22], 0.7, see("#24100a", 0.5));
    p.high(2).rod([-40, 0, 38, 0], 4.5, "#5e3021");
  } },
  // A round hut under thatch, with an opening to the right. 0 straw, 1 reed, 2 snow, 3 dark.
  hut: { reach: 62, draw: (p, look) => {
    p.high(0).glow(36, 0, 24, "#5b4630", 0.6);
    p.high(5).box(33, 0, 26, 22, C.DARK_WOOD).high(0).box(38, 0, 18, 15, C.DARK);
    roundRoof(p, 40, [C.THATCH, "#a89a55", "#8d7f6d", "#6b5136"][look] ?? C.THATCH, look + 5);
    if (look === 2) p.blob(-7, -7, 28, 26, C.SNOW, 4, 0.2);
    p.high(3).ball(0, 0, 5, C.DARK_WOOD).high(0);
  } },
  // A hut on poles over the water, with a deck around it.
  stiltHut: { reach: 74, draw: (p, look) => {
    for (const [x, y] of [[-42, -36], [42, -36], [-42, 36], [42, 36]]) p.high(3).ball(x, y, 4.5, C.DARK_WOOD);
    p.high(9).planks(0, 0, 92, 80, "#94754c", 11, look + 2);
    p.high(4).box(34, 0, 18, 20, C.DARK_WOOD).high(0).box(38, 0, 12, 14, C.DARK);
    p.part(-4, 0, 0, 0.88, () => roundRoof(p, 40, look % 2 ? "#a08f4a" : "#b99b52", look + 12));
    p.high(2).ball(-4, 0, 4.5, C.DARK_WOOD);
    if (look % 3 === 0) barrelTop(p, 34, -30, 6);
    if (look % 3 === 1) p.high(3).box(34, 30, 12, 12, C.WOOD, 0.2);
    p.high(0);
  } },
  // A round platform around a trunk with a small house on it, a railing and lanterns.
  treehouse: { reach: 78, draw: (p, look) => {
    around(6, (a) => p.high(3).horn(Math.cos(a) * 18, Math.sin(a) * 18, Math.cos(a) * 60, Math.sin(a) * 60, 9, 3, C.BARK, 5), 0.3);
    p.high(16).disc(0, 0, 54, "#7c5835");
    p.high(0).disc(0, 0, 51, "#a57c4d");
    for (let y = -48; y <= 48; y += 8) p.line([-Math.sqrt(51 * 51 - y * y), y, Math.sqrt(51 * 51 - y * y), y], 0.9, see("#2c1a0c", 0.5));
    around(18, (a, i) => { if (i !== 0) p.high(4).ball(Math.cos(a) * 51, Math.sin(a) * 51, 2.2, C.PALE_WOOD); });
    p.high(0).line([...Array(17)].flatMap((_, i) => [Math.cos(((i + 1) / 18) * Math.PI * 2) * 51, Math.sin(((i + 1) / 18) * Math.PI * 2) * 51]), 1, C.ROPE);
    p.part(-14, -4, look * 0.4 - 0.4, 1, () => {
      gableRoof(p, 50, 44, ["#7d9147", "#8a5536", "#5f7f58"][look % 3], 5, look);
    });
    p.high(9).leaves(-36, -32, 24, C.LEAF, look + 40).leaves(-40, 22, 19, "#5b9440", look + 50).leaves(8, -44, 17, "#437a33", look + 60).high(0);
  } },
  // Crooked, with a patched roof, a chimney, and a lamp by the door.
  witchHut: { reach: 88, draw: (p) => {
    p.glow(0, 0, 80, "#2a1f2c", 0.5);
    p.high(5).poly([44, -12, 66, -15, 68, 12, 45, 14], C.DARK_WOOD).high(0).poly([52, -8, 66, -10, 67, 7, 53, 9], C.DARK);
    p.high(13).poly([-52, -34, 6, -48, 50, -36, 56, 6, 44, 40, -8, 46, -50, 32, -60, -4], "#41334a", 0.3);
    p.high(3).poly([-52, -34, 6, -48, 50, -36, 26, -3, -22, 2], "#6b5377", 0.2).high(0);
    p.poly([50, -36, 56, 6, 44, 40, 26, -3], "#4b3a55").poly([-52, -34, -22, 2, -50, 32, -60, -4], "#5d4868").poly([-22, 2, 26, -3, 44, 40, -8, 46, -50, 32], "#3f3148");
    for (const [x1, y1, x2, y2] of [[-40, -30, 40, -31], [-32, -20, 36, -21], [-26, -10, 30, -12], [-30, 12, 32, 10], [-38, 22, 38, 22], [-44, 32, 42, 34]]) p.line([x1, y1, (x1 + x2) / 2, (y1 + y2) / 2 + 3, x2, y2], 0.8, see("#140d18", 0.6));
    p.high(2).poly([-6, -34, 12, -36, 14, -20, -5, -19], "#8a6b3f").poly([4, 16, 20, 14, 21, 30, 6, 31], "#7d7a45").high(0);
    for (const [x, y] of [[-3, -31], [9, -32], [10, -23], [7, 19], [17, 18]]) p.disc(x, y, 0.9, C.DARK);
    p.high(3).rod([-22, 2, 26, -3], 5, "#2c2133").high(10).rock(-34, 12, 12, C.DARK_STONE, 5).high(0).disc(-36, 10, 5.5, "#15100f");
    p.high(3).leaves(-46, -24, 13, "#5d6f34", 8).leaves(34, 34, 11, "#6a7a38", 9).high(0);
    p.glow(66, -24, 18, "#a5ff6a", 0.7).high(4).ball(66, -24, 4, "#d6ff9a").high(0);
  } },
  // Hides over crooked poles that stick out on top, with bones by the opening.
  goblinHut: { reach: 60, draw: (p, look) => {
    const color = ["#8a6540", "#7a5a3f", "#94704a"][look % 3];
    p.high(10).blob(0, 0, 40, 38, tinted(color, 0.8), look + 2, 0.12).high(0);
    around(7, (a, i) => {
      const b = a + (Math.PI * 2) / 7;
      p.poly([0, 0, Math.cos(a) * 39, Math.sin(a) * 39, Math.cos((a + b) / 2) * 36, Math.sin((a + b) / 2) * 36, Math.cos(b) * 39, Math.sin(b) * 39], tinted(color, 0.85 + ((i * 3) % 4) * 0.1), 0.22);
      p.line([Math.cos(a) * 14, Math.sin(a) * 14, Math.cos(a) * 36, Math.sin(a) * 36], 1.4, see("#e8d5a6", 0.6));
    }, 0.45);
    p.poly([14, 0, 43, -13, 43, 13], C.DARK);
    around(6, (a, i) => p.high(5).rod([0, 0, Math.cos(a) * (13 + (i % 3) * 4), Math.sin(a) * (13 + (i % 3) * 4)], 3, C.DARK_WOOD), look);
    p.high(0).ball(0, 0, 4, C.DARK_WOOD);
    for (const s of [-1, 1]) p.high(3).horn(40, s * 14, 50, s * 6, 5, 1, C.BONE, s * 5);
    p.high(0);
  } },
  // A round tent of felt with patterned bands, a smoke hole and a painted door to the right.
  yurt: { reach: 72, draw: (p, look) => {
    const band = [C.RED, C.BLUE, "#c48a2c", "#55803f"][look % 4];
    p.high(4).box(47, 0, 16, 26, "#7a4a2a").high(0).box(50, 0, 10, 18, band);
    p.high(11).disc(0, 0, 48, "#d8cba9", 0.26).high(0);
    p.ctx.lineWidth = 6;
    p.ctx.strokeStyle = tinted(band, 0.95);
    p.ctx.beginPath();
    p.ctx.arc(0, 0, 42, 0, Math.PI * 2);
    p.ctx.stroke();
    around(20, (a) => p.box(Math.cos(a) * 42, Math.sin(a) * 42, 4, 4, "#f0e3b8", a + Math.PI / 4));
    p.high(3).disc(0, 0, 35, "#ece1c4", 0.24).high(0);
    around(18, (a) => p.line([Math.cos(a) * 13, Math.sin(a) * 13, Math.cos(a) * 34, Math.sin(a) * 34], 0.8, see("#8b7a55", 0.7)));
    p.high(3).disc(0, 0, 13, band).high(0).disc(0, 0, 8.5, "#241a14");
    around(4, (a) => p.line([0, 0, Math.cos(a) * 12, Math.sin(a) * 12], 1.6, C.DARK_WOOD), 0.4);
  } },
  // A ridge tent with an open front to the right. The look is its cloth (see TENTS); 6 and 7 are of fur.
  tent: { reach: 50, draw: (p, look) => {
    const color = TENTS[look % TENTS.length];
    for (const [x, y] of [[-34, -30], [32, -30], [-34, 30], [32, 30]]) p.line([x * 0.8, y * 0.7, x, y], 0.8, C.ROPE).ball(x, y, 1.6, C.DARK_WOOD);
    p.high(8).poly([-30, -23, 28, -25, 33, 0, 28, 25, -30, 23], tinted(color, 0.8)).high(0);
    p.poly([-30, -23, 28, -25, 33, 0, -32, 0], tinted(color, 1.1), 0.14).poly([-32, 0, 33, 0, 28, 25, -30, 23], tinted(color, 0.8), 0.14);
    p.poly([12, 0, 28, -13, 33, 0, 28, 13], C.DARK);
    for (const x of [-17, -3]) p.line([x, -23, x, 0, x, 23], 1.6, see(tinted(color, 0.62), 0.8));
    if (look >= 6) p.dots(-6, 0, 22, 50, 1, [tinted(color, 1.3), tinted(color, 0.65)], look);
    p.high(3).rod([-34, 0, 34, 0], 3, C.DARK_WOOD).high(0);
  } },
  // A platform of planks on four poles, high above the ground, with a ladder.
  watchPlatform: { reach: 58, draw: (p, look) => {
    for (const [x, y] of [[-30, -30], [30, -30], [-30, 30], [30, 30]]) p.high(3).horn(x, y, x * 0.8, y * 0.8, 8, 6, C.DARK_WOOD);
    p.high(16).planks(0, 0, 50, 50, C.WOOD, 7, 3);
    for (const s of [-1, 1]) p.high(3).rod([-25, s * 25, 25, s * 25], 3, C.PALE_WOOD).rod([-25, s * 25, -25, 0], 3, C.PALE_WOOD);
    for (const y of [-5, 5]) p.high(1).rod([22, y, 44, y], 2, C.PALE_WOOD);
    for (let x = 27; x < 44; x += 5) p.high(0).line([x, -5, x, 5], 1.6, C.PALE_WOOD);
    if (look === 1) flag(p, -22, -22, 26, C.BLUE);
    else p.high(5).ball(-8, 2, 7, "#5b636b").high(0).disc(-8, 2, 4.5, "#2a1c16").glow(-8, 2, 9, C.FIRE, 0.9);
  } },
  // A round tower of old stone, broken on one side: its inside is dark, with rubble.
  tower: { reach: 92, draw: (p, look) => {
    p.of("rock").high(12).blob(0, 0, 60, 60, look === 1 ? "#5a524c" : C.DARK_STONE, 5, 0.05).high(0);
    for (const [r, count, light] of [[53, 18, 1.02], [40, 14, 1.14]] as const) {
      around(count, (a, i) => {
        const wide = (r * Math.PI * 2) / count / 2 - 0.7;
        if (r === 40 && (i === 1 || i === 2 || i === 3)) return;
        if (r === 53 && i === 2) return;
        p.high(r === 40 ? 4 : 2);
        p.part(Math.cos(a) * r, Math.sin(a) * r, a + Math.PI / 2, 1, () => p.box(0, 0, wide * 2, 12.5, tinted(look === 1 ? "#6d625a" : C.STONE, light * (0.88 + ((i * 7) % 5) * 0.05)), 0, 0.16));
      });
    }
    p.of().high(0).disc(0, 0, 32, "#2b2620").glow(-6, -6, 30, "#000000", 0.55);
    for (const [x, y, r] of [[4, 8, 9], [16, -2, 7], [-6, 17, 6], [12, 18, 8], [44, 38, 9], [62, 30, 6], [54, 52, 7], [36, 60, 5]]) p.high(3).rock(x, y, r, C.STONE, x + 70);
    p.high(2).rod([-26, -12, 12, -20], 4, C.DARK_WOOD).rod([-20, 10, 4, -26], 4, C.DARK_WOOD);
    p.high(3).leaves(-48, 28, 12, "#5f7f36", 6).leaves(-34, 48, 9, "#6b8a3c", 7).high(0);
  } },
  // The house of the dead: a roof of stone with a ridge, pillars in front and stairs into the dark.
  crypt: { reach: 74, draw: (p) => {
    p.of("masonry").high(3).box(0, 0, 100, 84, C.STONE);
    p.high(11).box(0, -8, 88, 60, "#827d78").high(0).box(0, -23, 88, 30, "#9f9a93", 0, 0.12).box(0, 7, 88, 30, "#6f6a66", 0, 0.12);
    for (let x = -36; x <= 36; x += 12) p.line([x, -37, x, 21], 0.7, see("#25211e", 0.5));
    p.of("rock").high(3).box(0, -8, 92, 6, "#6d6964").of().high(0);
    p.box(0, 32, 26, 20, "#0e0b0b");
    for (let i = 0; i < 4; i++) p.box(0, 40 - i * 5, 26, 4.6, tinted("#8d8780", 1 - i * 0.24), 0, 0.05);
    for (const x of [-32, -20, 20, 32]) p.high(6).ball(x, 30, 5.5, "#aba59b");
    p.high(3).leaves(-42, -34, 10, "#54663a", 4).high(0);
  } },
  // The mouth of a mine in a frame of heavy beams, dark inside; it opens to the right.
  mineMouth: { reach: 66, draw: (p) => {
    p.high(0).poly([-34, -20, 18, -24, 18, 24, -34, 20], "#0c0908", 0).glow(-10, 0, 34, "#000000", 0.8);
    for (const x of [-20, 0, 20]) p.high(8).rod([x, -32, x, 32], 8, x === 20 ? C.WOOD : C.DARK_WOOD);
    for (const s of [-1, 1]) p.high(6).rod([-28, s * 28, 26, s * 28], 7, C.WOOD).high(3).rock(-6, s * 42, 13, "#7d756b", 4 + s).rock(20, s * 42, 9, "#8a8175", 8 + s);
    p.high(4).planks(26, 0, 8, 40, C.PALE_WOOD, 1).high(0);
    for (const y of [-14, 0, 14]) p.ball(26, y, 1.4, C.IRON);
  } },
  // An arm with a rope that lifts a block of stone.
  crane: { reach: 84, draw: (p) => {
    p.high(3).planks(0, 0, 42, 42, C.DARK_WOOD, 5);
    for (const a of [0.8, 2.35, 3.93, 5.5]) p.high(5).rod([Math.cos(a) * 26, Math.sin(a) * 26, 0, 0], 5, C.WOOD);
    p.high(9).disc(-20, 0, 12, C.WOOD).high(0);
    around(8, (a) => p.line([-20, 0, -20 + Math.cos(a) * 12, Math.sin(a) * 12], 1.4, C.DARK_WOOD));
    p.of("rock").high(5).box(66, 0, 20, 20, C.STONE, 0.2).of().high(0).line([56, 0, 76, 0], 1.4, C.ROPE).line([66, -10, 66, 10], 1.4, C.ROPE);
    p.high(16).rod([-26, 0, 66, 0], 6.5, C.PALE_WOOD).high(0).line([-20, 0, 66, 0], 1, C.ROPE).ball(66, 0, 4, C.IRON);
  } },
  // Two closed doors of heavy planks with bands of iron and a beam across.
  gateDoors: { reach: 78, draw: (p) => {
    for (const side of [-1, 1]) {
      p.high(6).box(side * 30, 0, 59, 40, "#6b4629").high(0);
      for (let i = 1; i < 6; i++) p.line([side * i * 10, -19, side * i * 10, 19], 1, see("#1d1008", 0.7));
      for (const y of [-12, 12]) {
        p.high(1).box(side * 31, y, 52, 6, C.IRON).high(0);
        for (const x of [12, 26, 40, 52]) p.ball(side * x, y, 1.9, C.STEEL);
      }
      p.high(2).disc(side * 7, 0, 4.5, C.GOLD).high(0).disc(side * 7, 0, 2.5, "#6b4629");
    }
    p.high(4).rod([-48, 0, 48, 0], 7, C.PALE_WOOD).high(0);
  } },
  // Four beams and rope: gallows with a cage that hangs from it. The cage is on the right.
  gibbet: { reach: 46, draw: (p) => {
    p.high(3).planks(-14, 0, 26, 26, C.GREY_WOOD, 4).high(12).rod([-14, 0, 24, 0], 6, C.DARK_WOOD).rod([-14, 0, 2, 0], 9, C.DARK_WOOD);
    p.high(8).disc(26, 0, 11, "#3a3f45").high(0).disc(26, 0, 9, "#1d1a18").ball(24, -1, 4, C.BONE);
    around(8, (a) => p.line([26, 0, 26 + Math.cos(a) * 11, Math.sin(a) * 11], 1.4, C.STEEL));
  } },
} satisfies Record<string, Drawing>;

export const YARD = {
  // A field scarecrow with spread arms, a hat and a crow on it.
  scarecrow: { reach: 32, draw: (p) => {
    p.high(8).rod([0, -24, 0, 24], 3, C.WOOD).smooth([-7, -20, 7, -20, 9, 20, -9, 20], "#7c6a4a").poly([-7, -9, 9, -10, 8, 9, -6, 9], "#a4523b");
    for (const s of [-1, 1]) for (const k of [-3, 0, 3]) p.high(0).line([k, s * 21, k * 1.6, s * 27], 1.1, C.THATCH);
    p.high(5).disc(0, 0, 11, "#8a6a34").high(3).disc(-1, -1, 5.5, "#a5823f").high(4).oval(1, 17, 3.2, 5, "#201f26").high(0);
  } },
  hayBale: { reach: 24, draw: (p, look) => {
    if (look === 1) {
      roundRoof(p, 19, "#d3ae4f", 9, 40);
      return;
    }
    p.high(6).box(0, 0, 30, 19, "#cfa748").high(0).dots(0, 0, 9, 40, 0.7, ["#f0d27c", "#9b7a2e"], 3);
    for (const x of [-8, 8]) p.line([x, -9, x, 9], 1.4, "#7a5a2a");
  } },
  // One stretch of fence of poles and rails, 60 long.
  fence: { reach: 36, draw: (p, look) => {
    const color = [C.WOOD, C.GREY_WOOD, C.BONE, C.IRON][look] ?? C.WOOD;
    for (const y of [-1.5, 1.5]) p.high(4).rod([-30, y, 30, y], look === 3 ? 1.4 : 2, color);
    for (let x = -30; x <= 30; x += look === 3 ? 6 : 15) look === 3 ? p.high(5).poly([x - 1.6, 0, x, -3, x + 1.6, 0, x, 3], color) : pole(p, x, 0, look === 2 ? 3 : 3.2, tinted(color, 0.85));
    p.high(0);
  } },
  // Sharp stakes in the ground, 60 long, that point up on the screen when it is not turned.
  spikes: { reach: 40, draw: (p) => {
    // They lean outward over a beam: from above their feet and their points show.
    for (let i = 0; i < 9; i++) p.high(7).horn(-28 + i * 7, 9, -29 + i * 7.3, -6 - (i % 3) * 2.4, 6, 0.8, i % 2 ? C.WOOD : C.PALE_WOOD).high(0).disc(-28 + i * 7, 9.4, 2.8, C.PALE_WOOD).disc(-28 + i * 7, 9.4, 1.1, C.WOOD);
    p.high(3).rod([-31, 3, 31, 3], 3, C.DARK_WOOD).high(0);
  } },
  // A bridge of planks on ropes, high between two platforms, 100 long.
  ropeBridge: { reach: 64, draw: (p) => {
    p.high(12);
    for (let x = -48; x <= 48; x += 7) p.box(x, Math.sin(x / 20) * 1.2, 5.4, 19, x % 2 ? C.WOOD : C.PALE_WOOD, Math.sin(x) * 0.07);
    p.high(9);
    for (const y of [-10.5, 10.5]) p.line([-52, y, 0, y * 1.12, 52, y], 2, C.ROPE);
    p.high(0);
  } },
  // Two wheels and two poles to pull. 0 empty, 1 hay, 2 ore, 3 burnt, 4 barrels, 5 pumpkins, 6 bones.
  cart: { reach: 44, draw: (p, look) => {
    const wood = look === 3 ? C.CHAR : C.WOOD;
    for (const y of [-8, 8]) p.high(3).rod([16, y, 38, y * 0.7], 2.6, wood);
    wheel(p, -6, -16), wheel(p, -6, 16);
    p.high(6).planks(-4, 0, 42, 26, wood, 4, look + 1).high(2);
    for (const y of [-13, 13]) p.rod([-25, y, 17, y], 2.4, tinted(wood, 0.8));
    if (look === 1) p.high(4).blob(-4, 0, 21, 14, "#d3ae4f", 4, 0.16).high(0).dots(-4, 0, 15, 40, 0.8, ["#f0d27c", "#9b7a2e"], 2);
    if (look === 2) for (const [x, y] of [[-14, -5], [-4, 4], [6, -4], [-14, 6], [5, 6], [-5, -6]]) p.high(3).rock(x, y, 6.5, "#8a7a6a", x + 30);
    if (look === 4) barrelTop(p, -13, 0, 9), barrelTop(p, 6, 0, 9);
    if (look === 5) for (const [x, y] of [[-13, -5], [-2, 4], [8, -4], [-13, 6]]) p.high(3).ball(x, y, 6, "#d8772a").high(0).line([x, y - 5, x, y + 5], 0.8, "#9b4f18");
    if (look === 6) for (let i = 0; i < 6; i++) p.high(2).rod([-18 + i * 5, -8, -10 + i * 4, 8], 2.4, C.BONE);
    p.high(0);
  } },
  // A covered wagon.
  wagon: { reach: 58, draw: (p, look) => {
    for (const x of [-22, 18]) wheel(p, x, -21, 10), wheel(p, x, 21, 10);
    p.high(3).rod([30, 0, 52, 0], 3, C.WOOD).high(7).box(-2, 0, 66, 34, C.WOOD);
    const cloth = [C.CLOTH, "#b8543a", "#4c7d86"][look % 3];
    p.high(5).smooth([-34, -21, -20, -23, 0, -21, 20, -23, 28, -20, 28, 20, 20, 23, 0, 21, -20, 23, -34, 21, -36, 0], cloth, 0.32).high(0);
    for (const x of [-22, -6, 10]) p.line([x, -21, x + 1.5, 0, x, 21], 1.5, see("#7c6b4a", 0.8));
  } },
  crate: { reach: 18, draw: (p, look) => {
    p.high(6).planks(0, 0, 21, 21, look === 1 ? C.PALE_WOOD : C.WOOD, 4, look + 2).high(0);
    for (const s of [-1, 1]) p.box(0, s * 9.4, 21, 2.6, C.DARK_WOOD).box(s * 9.4, 0, 2.6, 21, C.DARK_WOOD);
    p.line([-8, -8, 8, 8], 2.4, C.DARK_WOOD);
  } },
  barrel: { reach: 15, draw: (p) => barrelTop(p, 0, 0, 9.5) },
  // Three barrels, of which one lies on its side.
  barrels: { reach: 30, draw: (p) => {
    barrelTop(p, -11, -7, 9.5), barrelTop(p, 9, -10, 9.5);
    p.part(2, 12, 0.2, 1, () => {
      p.high(5).smooth([-13, -7, 0, -9.5, 13, -7, 14, 0, 13, 7, 0, 9.5, -13, 7, -14, 0], C.WOOD, 0.35).high(0);
      for (const x of [-9, 9]) p.line([x, -8, x * 1.1, 0, x, 8], 2, C.IRON);
    });
  } },
  // 0 closed, 1 open and full of gold.
  chest: { reach: 26, draw: (p, look) => {
    if (look === 1) p.high(3).box(0, -12, 28, 9, "#7a4a26").high(0).line([-10, -12, 10, -12], 1.6, C.GOLD);
    p.high(5).box(0, 0, 28, 18, "#7a4a26").high(0);
    if (look === 1) p.box(0, 0, 23, 13, "#3a2210").dots(0, 0, 7, 46, 1.6, [C.GOLD, "#f7d96b", "#b8841f"], 6).ball(5, -2, 2, "#d23c4a").ball(-5, 2, 1.8, "#4ab0d2");
    else {
      for (const x of [-10, 0, 10]) p.box(x, 0, 2.6, 18, C.GOLD);
      p.high(1).disc(0, 7, 2.6, C.GOLD).high(0);
    }
  } },
  // Logs next to each other with one layer on top; the cut ends are on the right.
  logPile: { reach: 46, draw: (p, look) => {
    const color = look === 1 ? "#a08a6a" : BARKS[look % 2];
    const logs = [[-15, 0], [-5, 0], [5, 0], [15, 0], [-10, 5], [0, 5], [10, 5], [-5, 9], [5, 9]];
    for (const [y, up] of logs) {
      const x = ((y * 7 + up) % 5) - 2;
      p.high(4).rod([x - 30, y, x + 30, y], 10, tinted(color, 0.88 + up * 0.03)).high(0);
      p.oval(x + 32, y, 2.4, 4.6, C.PALE_WOOD).oval(x + 32, y, 1, 2.2, "#8d6a40");
    }
  } },
  // One trunk on the ground.
  log: { reach: 48, draw: (p, look) => {
    p.high(4).horn(-38, 0, 36, 0, 15, 12, look === 1 ? C.CHAR : BARKS[look === 2 ? 1 : 0], 3).high(0);
    for (let i = 0; i < 7; i++) p.line([-32 + i * 10, -3 + (i % 3) * 3, -24 + i * 10, -2 + (i % 3) * 3], 0.8, see("#120c08", 0.5));
    p.oval(37, 0, 3, 6, look === 1 ? "#4a3a30" : C.PALE_WOOD).high(3).horn(-10, 5, -4, 19, 5, 3, look === 1 ? C.CHAR : C.BARK).high(0);
    if (look === 2) p.leaves(-18, -2, 8, C.MOSS, 3).leaves(8, 1, 6, C.MOSS, 4);
  } },
  // 0 fresh, 1 old with moss, 2 burnt, 3 with an axe in it.
  stump: { reach: 24, draw: (p, look) => {
    const bark = look === 2 ? C.CHAR : C.BARK;
    around(5, (a) => p.high(1).horn(Math.cos(a) * 7, Math.sin(a) * 7, Math.cos(a) * 18, Math.sin(a) * 18, 8, 2, bark), 0.5 + look);
    p.high(4).blob(0, 0, 12.5, 12, bark, look + 3, 0.06).high(0).disc(0, 0, 9.6, look === 2 ? "#4b4039" : look === 1 ? "#8d7a55" : "#c79f69");
    for (const r of [6.6, 3.8, 1.6]) {
      p.ctx.beginPath();
      p.ctx.arc(-0.6, -0.4, r, 0, Math.PI * 2);
      p.ctx.lineWidth = 0.8;
      p.ctx.strokeStyle = see("#5a3b1d", 0.7);
      p.ctx.stroke();
    }
    if (look === 1) p.leaves(-7, 6, 6, C.MOSS, 4);
    if (look === 3) p.high(5).rod([0, 0, 18, 10], 2.6, C.PALE_WOOD).poly([-5, -5, 3, -4, 4, 3, -3, 4], C.STEEL).high(0);
  } },
  // A log on two crosses, half sawn, with sawdust under it.
  sawhorse: { reach: 40, draw: (p) => {
    p.glow(6, 2, 24, "#e3c48a", 0.8);
    for (const x of [-18, 18]) p.high(4).rod([x - 5, -14, x + 5, 14], 3.4, C.WOOD).rod([x + 5, -14, x - 5, 14], 3.4, C.WOOD);
    p.high(8).rod([-32, 0, 32, 0], 12, C.BARK).high(0).oval(33, 0, 2.6, 5.6, C.PALE_WOOD);
    p.high(4).box(5, 0, 2.4, 34, C.STEEL).rod([5, -17, 5, -22], 3.4, C.WOOD).rod([5, 17, 5, 22], 3.4, C.WOOD).high(0);
  } },
  // 0 with mugs, 1 empty, 2 maps, 3 feast.
  table: { reach: 38, draw: (p, look) => {
    for (const s of [-1, 1]) p.high(3).planks(0, s * 21, 46, 8, C.DARK_WOOD, 1, 2);
    p.high(6).planks(0, 0, 52, 24, C.WOOD, 4, look + 3).high(2);
    if (look === 0) for (const [x, y] of [[-16, -5], [2, 5], [15, -4]]) p.disc(x, y, 3.2, C.PALE_WOOD).disc(x, y, 2.1, "#f2e2b0");
    if (look === 2) p.box(-4, 0, 28, 16, "#e6d6a8", 0.1).high(0).line([-14, 3, -6, -3, 2, 2, 7, -3], 0.8, C.RED);
    if (look === 3) p.oval(0, 0, 9, 6, "#a8602f").disc(-17, 2, 4, "#d9cda9").disc(17, -2, 4, "#b5402f");
    p.high(0);
  } },
  bench: { reach: 24, draw: (p, look) => {
    if (look === 1) return void p.high(4).rock(-10, 0, 8, C.STONE, 2).rock(10, 0, 8, C.STONE, 3).of("rock").high(5).box(0, 0, 38, 12, tinted(C.STONE, 1.1)).of().high(0);
    p.high(4).planks(0, 0, 38, 12, C.WOOD, 3, 5).high(3).box(0, -8, 38, 3, C.DARK_WOOD).high(0);
  } },
  // A lantern on a pole. 0 warm, 1 blue, 2 green.
  lantern: { reach: 32, draw: (p, look) => {
    const light = ["#ffcf6a", "#8fe0ff", "#b6ff7d"][look] ?? "#ffcf6a";
    p.glow(0, 0, 30, light, 0.5).high(8).disc(0, 0, 6.2, C.IRON).high(0).ball(0, 0, 4, light);
    around(4, (a) => p.line([0, 0, Math.cos(a) * 6, Math.sin(a) * 6], 1, "#2b2e33"), Math.PI / 4);
  } },
  // An iron bowl with fire on a foot.
  brazier: { reach: 34, draw: (p, look) => {
    p.glow(0, 0, 32, look === 1 ? "#7fd0ff" : C.FIRE, 0.4);
    around(3, (a) => p.high(3).rod([0, 0, Math.cos(a) * 14, Math.sin(a) * 14], 3, C.IRON), 0.5);
    p.high(6).disc(0, 0, 11, look === 2 ? C.GOLD : C.IRON, 0.35).high(0).disc(0, 0, 8.3, "#2a1713").glow(0, 0, 8.3, look === 1 ? "#7fd0ff" : "#ffb03a", 1);
  } },
  campfire: { reach: 42, draw: (p) => fireplace(p, 19) },
  // A big fire of stacked logs, to be seen from far.
  bonfire: { reach: 80, draw: (p) => {
    fireplace(p, 34);
    around(9, (a) => p.high(6).rod([Math.cos(a) * 31, Math.sin(a) * 31, Math.cos(a) * 4, Math.sin(a) * 4], 7, C.DARK_WOOD), 0.2);
    p.high(0).glow(0, 0, 24, "#ffb03a", 0.95);
  } },
  signpost: { reach: 30, draw: (p) => {
    // Two boards on a post, each pointing somewhere else: from above their upper edges show.
    p.part(0, 0, 0.5, 1, () => void p.high(6).poly([4, -2, -18, -2, -23, 0, -18, 2, 4, 2], C.WOOD));
    p.high(9).poly([-5, -2.2, 20, -2.2, 26, 0, 20, 2.2, -5, 2.2], C.PALE_WOOD).high(3).ball(0, 0, 4, C.DARK_WOOD).high(0);
  } },
  // A pole with a long flag in the wind to the right. The look is its color (see FLAGS).
  banner: { reach: 48, draw: (p, look) => {
    p.high(3).rock(0, 0, 6.5, C.DARK_STONE, 3);
    flag(p, 1, 0, 36, FLAGS[look % FLAGS.length]);
    p.high(6).ball(0, 0, 3, C.GOLD).high(0);
  } },
  // 0 red, 1 blue, 2 fur.
  rug: { reach: 34, draw: (p, look) => {
    if (look === 2) return void p.smooth([-26, -8, -20, -18, -6, -12, 10, -14, 22, -20, 26, -8, 18, 0, 26, 8, 22, 20, 10, 14, -6, 12, -20, 18, -26, 8, -30, 0], "#8b6b4a", 0.15).dots(0, 0, 14, 40, 0.9, ["#a98761", "#6d5137"], 3);
    const color = [C.RED, C.BLUE][look] ?? "#a87a2c";
    for (let y = -14; y <= 14; y += 3.5) p.line([-31, y, 31, y], 0.9, "#eadcb4");
    p.box(0, 0, 58, 34, color, 0, 0.08).box(0, 0, 50, 27, "#e3c98e", 0, 0.05).box(0, 0, 46, 23, color, 0, 0.08);
    for (const x of [-15, 0, 15]) p.poly([x - 6, 0, x, -7, x + 6, 0, x, 7], "#e3c98e", 0.05).poly([x - 3, 0, x, -3.6, x + 3, 0, x, 3.6], "#2f3d55", 0.05);
  } },
  // A round target of straw on a stand, with arrows.
  target: { reach: 30, draw: (p) => {
    p.high(4).rod([8, -14, -8, 0, 8, 14], 3, C.WOOD).high(6).box(0, 0, 9, 34, "#cfa748").high(0);
    ["#f0ead8", C.RED, "#f0ead8", C.RED].forEach((c, i) => p.box(-5.6, 0, 3, 30 - i * 8, c));
    for (const [y, a] of [[-3, 0.1], [5, -0.12], [1, 0.02]]) p.high(3).line([-6, y, -24, y + a * 40], 1.3, C.PALE_WOOD).line([-21, y + a * 34, -25, y + a * 42], 3, "#d8e6ec").high(0);
  } },
  // A low rack of two beams with swords and an axe laid across it.
  weaponRack: { reach: 36, draw: (p) => {
    for (const x of [-27, 27]) p.high(4).rod([x, -9, x, 9], 4, C.DARK_WOOD);
    for (const y of [-7, 7]) p.high(5).rod([-30, y, 30, y], 3.4, C.WOOD);
    [[-17, C.STEEL], [-7, C.STEEL], [4, C.PALE_WOOD], [15, C.STEEL]].forEach(([x, c], i) => {
      const at = x as number;
      p.high(2).horn(at, 13, at + 1, -16, 3.4, 1.4, c as string);
      if (i === 2) p.poly([at - 2, -10, at + 7, -14, at + 7, -3, at - 1, -6], C.STEEL);
      else p.box(at, 8, 9, 2.4, i === 1 ? C.GOLD : C.DARK_WOOD);
    });
    p.high(0);
  } },
  // A dummy of straw to practise on, with a painted mark and a shield.
  dummy: { reach: 28, draw: (p) => {
    p.high(6).rod([0, -20, 0, 20], 4.4, C.WOOD).oval(0, 0, 9, 13, "#cfa748").high(0);
    for (const y of [-7, 7]) p.line([-7, y, 8, y], 1.4, "#7a5a2a");
    p.high(4).ball(0, 0, 6.4, "#e0c078").high(3).disc(5, 17, 7.5, C.RED).disc(5, 17, 2.6, C.STEEL).high(0);
  } },
  flowerBed: { reach: 34, draw: (p, look) => {
    p.of("rock").high(2).blob(0, 0, 27, 16, C.STONE, 6, 0.07).of("ground").high(0).blob(0, 0, 23, 12.5, "#5d4829", 7, 0.07).of();
    const random = randomOf(look + 9);
    for (let i = 0; i < 34; i++) {
      const [x, y] = [(random() - 0.5) * 40 * 0.98, (random() - 0.5) * 18];
      p.disc(x, y, 2.4, i % 2 ? "#4d8b36" : "#68a544");
      if (i % 2) p.disc(x, y - 0.6, 1.9, [["#e8596b", "#f7d154", "#f5f0e8"], ["#8a6fd8", "#f5f0e8", "#5fa5e8"], ["#f7a13c", "#f7d154", "#d8483c"]][look % 3][i % 3]);
    }
  } },
  // Rows of vegetables in a bed with a wooden edge.
  garden: { reach: 48, draw: (p, look) => {
    p.high(2).box(0, 0, 72, 46, C.WOOD).high(0).of("ground").box(0, 0, 66, 40, "#6b4d33", 0, 0.08).of();
    for (let row = 0; row < 4; row++) {
      const y = -15 + row * 10;
      p.line([-30, y + 4, 30, y + 4], 1.6, "#3a2717");
      for (let x = -28; x <= 28; x += 9) {
        const kind = (row + look) % 4;
        if (kind === 0) p.high(2).leaves(x, y, 4.6, "#74ad4a", x + 50, 0.4);
        else if (kind === 1) p.high(2).ball(x, y, 3.8, "#d8772a").high(0).disc(x, y, 1.2, C.LEAF);
        else if (kind === 2) p.high(1).leaves(x, y, 4, "#3f7d35", x + 80, 0.4).high(0).disc(x + 1, y, 1.4, C.RED);
        else around(6, (a) => p.line([x, y, x + Math.cos(a) * 4, y + Math.sin(a) * 4], 1.2, "#8cc152"), 0.3);
      }
    }
    p.high(0);
  } },
  // A black pot over a fire. 0 green, 1 stew.
  cauldron: { reach: 44, draw: (p, look) => {
    fireplace(p, 21);
    around(3, (a) => p.high(5).rod([Math.cos(a) * 25, Math.sin(a) * 25, Math.cos(a) * 15, Math.sin(a) * 15], 3.4, C.IRON), 0.5);
    p.high(7).disc(0, 0, 16.5, "#33363b", 0.45).high(0).disc(0, 0, 13, "#191a1d");
    p.disc(0, 0, 12, look === 1 ? "#a8622f" : "#6fd44a").glow(0, 0, look === 1 ? 14 : 24, look === 1 ? "#e8a45a" : "#9dff62", 0.5);
    for (const [x, y, r] of [[-4, -3, 2.6], [4, 2, 3.2], [-1, 6, 1.8], [5, -6, 1.6]]) p.ball(x, y, r, look === 1 ? "#d8995a" : "#c6ff93");
    p.high(4).rod([4, -2, 19, -15], 2.6, C.PALE_WOOD).high(0);
  } },
  // A high carved pole from above: the end of the trunk, with a painted rim, two wooden wings and a beak that sticks out.
  totem: { reach: 40, draw: (p, look) => {
    const paint = [C.RED, "#8f9a4a", "#5f7f9a"][look % 3];
    for (const s of [-1, 1]) {
      p.high(12).smooth([s * 6, -6, s * 18, -8, s * 28, -3, s * 27, 2, s * 17, 4, s * 6, 5], C.WOOD, 0.25).high(0);
      for (const x of [13, 18, 23]) p.line([s * x, -6 + (x - 13) * 0.25, s * (x + 1), 3 - (x - 13) * 0.2], 2, paint);
    }
    p.high(9).poly([-4, 7, 4, 7, 1.4, 18, -1.4, 18], "#d9a441").high(12).disc(0, 0, 12, tinted(C.WOOD, 0.8)).high(0).disc(0, 0, 10.6, paint).disc(0, 0, 8, C.PALE_WOOD);
    for (const r of [5.6, 3.2, 1.2]) {
      p.ctx.beginPath();
      p.ctx.arc(-0.4, 0.3, r, 0, Math.PI * 2);
      p.ctx.lineWidth = 0.8;
      p.ctx.strokeStyle = see("#5a3b1d", 0.7);
      p.ctx.stroke();
    }
    p.line([0, 0, 5, -6], 0.9, see("#3a2513", 0.8));
  } },
  // A skull on a stake, from above: the top of the head, with the brow and the nose in front.
  skullPole: { reach: 20, draw: (p) => {
    p.high(3).ball(1.5, 5, 2.6, C.DARK_WOOD).high(7).oval(0, 5.6, 4, 3, tinted(C.BONE, 0.9)).oval(0, -0.6, 6.2, 7.4, C.BONE).high(0).glow(-2, -3, 4.5, "#ffffff", 0.5);
    p.line([0, -7, 0.5, -3, -0.4, 0], 0.6, see("#6d6048", 0.8)).line([-4.4, 0.6, 0, -0.4, 4.4, 0.6], 0.6, see("#6d6048", 0.6));
    for (const s of [-1, 1]) p.oval(s * 3, 5, 1.5, 0.8, C.DARK, s * 0.25);
  } },
  // A frame with a hide that dries on it.
  hideRack: { reach: 36, draw: (p, look) => {
    for (const x of [-25, 25]) p.high(6).rod([x, -15, x, 15], 3.4, C.DARK_WOOD);
    for (const y of [-14, 14]) p.high(6).rod([-28, y, 28, y], 3.4, C.WOOD);
    const color = [C.HIDE, "#7b6a5a", "#c9b48a", "#dfe6ea"][look % 4];
    p.high(3).smooth([-19, -9, -10, -6, 4, -10, 18, -8, 14, 0, 19, 9, 6, 7, -8, 10, -19, 8, -14, 0], color, 0.18).high(0);
    for (const [x, y] of [[-19, -9], [18, -8], [19, 9], [-19, 8]]) p.line([x, y, x * 1.28, y * 1.45], 0.8, C.ROPE);
  } },
  // Nets that dry between poles, with floats of cork; and one spread on the ground (look 1).
  net: { reach: 46, draw: (p, look) => {
    const mesh = (l: number, t: number, r: number, b: number) => {
      for (let k = 0; k <= 10; k++) {
        const [x, y] = [l + ((r - l) * k) / 10, t + ((b - t) * k) / 10];
        p.line([x, t, x + (look ? 3 : 0), (t + b) / 2, x - 1, b], 0.8, see("#6f5f42", 0.8)).line([l, y, (l + r) / 2, y + (look ? 2.5 : 1), r, y], 0.8, see("#6f5f42", 0.8));
      }
      for (let k = 0; k <= 6; k++) p.high(1).ball(l + ((r - l) * k) / 6, t, 2.2, k % 2 ? "#c9683a" : C.PALE_WOOD).high(0);
    };
    if (look === 1) return void mesh(-32, -20, 32, 20);
    p.high(6);
    mesh(-34, -8, 34, 8);
    for (const x of [-36, 36]) pole(p, x, -8, 4), pole(p, x, 8, 4);
    p.high(6).rod([-38, -8, 38, -8], 2.6, C.WOOD).high(0);
  } },
  // Fish that dry in the sun, laid across the bars of a low rack.
  fishRack: { reach: 42, draw: (p) => {
    for (const x of [-30, 0, 30]) p.high(4).rod([x, -14, x, 14], 3.4, C.DARK_WOOD);
    for (const y of [-11, -4, 4, 11]) p.high(4).rod([-34, y, 34, y], 1.8, C.WOOD);
    for (let i = 0; i < 6; i++) p.part(-24 + i * 9.6, (i % 2) * 2 - 1, (((i * 7) % 5) - 2) * 0.05, 1, () => {
      const color = i % 3 === 1 ? "#b9a98c" : "#93a7af";
      p.high(2).poly([-1.4, 7, -4, 13, 0, 11, 4, 13, 1.4, 7], tinted(color, 0.85)).smooth([0, -13, 3, -9, 3.6, -2, 1.8, 7, 0, 9, -1.8, 7, -3.6, -2, -3, -9], color, 0.35).high(0);
      p.line([0, -7, 0.4, 0, 0, 7], 0.8, tinted(color, 0.62)).disc(-1.7, -9, 0.7, C.DARK).disc(1.7, -9, 0.7, C.DARK).line([-2.6, -6.6, 0, -5.6, 2.6, -6.6], 0.6, tinted(color, 0.6));
    });
  } },
  // A round well of stone with a bucket.
  well: { reach: 32, draw: (p) => {
    p.of("rock").high(5).disc(0, 0, 21, C.DARK_STONE).high(0);
    around(12, (a, i) => p.part(Math.cos(a) * 17, Math.sin(a) * 17, a, 1, () => p.high(1).box(0, 0, 8, 8.4, tinted(C.STONE, i % 2 ? 0.95 : 1.12))));
    p.of().high(0).disc(0, 0, 12.5, "#14222b").pool(blobPoints(0.8, 0.8, 10.4, 10.4, 1, 0), "water").glow(-5, -5, 13, "#0a1a28", 0.6);
    p.high(8).rod([-24, 0, 24, 0], 4.4, C.DARK_WOOD).high(0).line([0, 0, 0, 6], 1.2, C.ROPE).high(4).disc(0, 9, 4.6, C.WOOD).high(0).disc(0, 9, 3, "#3fa7d6");
  } },
  // Rails on sleepers, 80 long.
  rails: { reach: 44, draw: (p) => {
    for (let x = -36; x <= 36; x += 10) p.high(1).box(x, 0, 4.6, 26, C.DARK_WOOD, (x % 3) * 0.02);
    for (const y of [-8, 8]) p.high(2).box(0, y, 80, 2.6, C.STEEL);
    p.high(0);
  } },
  // 0 ore, 1 gold, 2 coal, 3 empty.
  minecart: { reach: 32, draw: (p, look) => {
    for (const x of [-12, 12]) for (const y of [-11, 11]) p.high(2).box(x, y, 9, 4, "#33373c");
    p.high(7).box(0, 0, 40, 25, C.IRON, 0, 0.32).high(0).box(0, 0, 34, 19, "#201b18");
    const color = ["#a5714a", C.GOLD, "#33302f"][look];
    if (color) for (const [x, y] of [[-10, -4], [-2, 4], [7, -4], [-11, 4], [9, 5], [0, -5]]) p.high(3).rock(x, y, 6, color, x + 40);
    p.high(0);
  } },
  // A heap of 0 stone, 1 iron ore, 2 gold, 3 coal, 4 ice.
  orePile: { reach: 40, draw: (p, look) => {
    const [base, glint] = [[C.STONE, "#c9c2b5"], ["#80766c", "#c4713f"], ["#7d746a", "#ffd65c"], ["#3b3837", "#6d6a69"], ["#b8e2f2", "#ffffff"]][look] ?? [C.STONE, "#c9c2b5"];
    const random = randomOf(look + 31);
    for (const [r, n] of [[24, 12], [13, 7], [3, 2]]) around(n, (a, i) => p.high(4).rock(Math.cos(a) * r, Math.sin(a) * r * 0.85, 7 + random() * 4, base, i + r), random() * 3);
    p.high(0).dots(-1, -1, 21, 26, 1.3, [glint, tinted(glint, 0.8)], look + 3);
  } },
  // Blocks cut out of the rock (0) or out of the ice (1), in a stack.
  cutBlocks: { reach: 38, draw: (p, look) => {
    const color = look === 1 ? C.ICE : C.STONE;
    p.of(look === 1 ? "ice" : "rock");
    for (const [x, y, h] of [[-14, -11, 5], [12, -11, 5], [-14, 9, 5], [12, 10, 5], [-6, -3, 12]]) {
      p.high(h).box(x, y, 24, 18, color, ((x * y) % 5) * 0.02, 0.16).high(0).line([x - 9, y - 6, x + 8, y - 6], 1, see("#ffffff", 0.5));
    }
    p.of();
  } },
  ladder: { reach: 34, draw: (p) => {
    for (const y of [-6, 6]) p.high(4).rod([-30, y, 30, y], 3, C.PALE_WOOD);
    for (let x = -25; x <= 25; x += 8) p.high(2).rod([x, -6, x, 6], 2.4, C.WOOD);
    p.high(0);
  } },
  // A rope between two poles with laundry.
  clothesline: { reach: 44, draw: (p) => {
    // From above the laundry is as narrow as its folds over the rope.
    p.high(6).line([-36, 0, 36, 0], 1, C.ROPE);
    for (const x of [-36, 36]) pole(p, x, 0, 3);
    [["#e9e4d6", -22, 14], [C.BLUE, -4, 11], [C.RED, 11, 12], ["#e9e4d6", 25, 9]].forEach(([c, x, w]) => {
      const [at, wide, color] = [x as number, w as number, c as string];
      p.high(8).smooth([at - wide / 2, -1.6, at - wide / 4, -2.6, at, -1.5, at + wide / 4, -2.5, at + wide / 2, -1.6, at + wide / 2, 1.8, at + wide / 4, 1.2, at, 2.7, at - wide / 4, 1.5, at - wide / 2, 2.2], color, 0.2).high(0).line([at - wide / 2, 0, at + wide / 2, 0], 0.7, tinted(color, 0.7));
    });
  } },
  trough: { reach: 32, draw: (p) => p.high(4).box(0, 0, 46, 18, C.DARK_WOOD).high(0).pool([-20, -6.4, -20, -6.4, 20, -6.4, 20, -6.4, 20, 6.4, 20, 6.4, -20, 6.4, -20, 6.4], "water") && undefined },
  // A horse that grazes; its head is on the right. 0 brown, 1 grey, 2 black.
  horse: { reach: 40, draw: (p, look) => {
    const coat = ["#8a5a35", "#b9b2a6", "#3f3733"][look % 3];
    const mane = ["#3a2417", "#6d675e", "#191513"][look % 3];
    p.high(3).horn(-20, 0, -34, 5, 6, 2, mane, 4);
    for (const [x, y] of [[-14, -9], [-14, 9], [10, -9], [10, 9]]) p.high(1).ball(x, y, 3.2, tinted(coat, 0.7));
    p.high(7).smooth([-22, -8, -10, -11, 4, -9, 14, -7, 17, 0, 14, 7, 4, 9, -10, 11, -22, 8, -24, 0], coat, 0.3).high(3).horn(10, 0, 27, 0, 12, 7, coat).smooth([23, -4.5, 33, -3.5, 36, 0, 33, 3.5, 23, 4.5], coat);
    p.high(0).line([4, 0, 14, 0, 26, 0], 3.4, mane).ball(24, -4.6, 1.7, coat).ball(24, 4.6, 1.7, coat);
  } },
  // Steps into the wall of a pit or the water: 0 wood, 1 stone.
  stairs: { reach: 34, draw: (p, look) => {
    if (look === 1) p.of("rock");
    for (let i = 0; i < 6; i++) p.high(3 - i * 0.4).box(-22 + i * 9, 0, 9.4, 38, tinted(look === 1 ? C.STONE : C.WOOD, 1.15 - i * 0.12), 0, 0.08);
    p.high(0).of();
  } },
  // Knocked over and split: what is left of a fence, a wagon or a wall. 0 wood, 1 burnt.
  brokenPlanks: { reach: 34, draw: (p, look) => {
    const random = randomOf(look + 71);
    for (let i = 0; i < 8; i++) p.high(2).box((random() - 0.5) * 34, (random() - 0.5) * 30, 18 + random() * 14, 4.6, look === 1 ? tinted(C.CHAR, 0.9 + random() * 0.5) : tinted(C.GREY_WOOD, 0.8 + random() * 0.4), random() * 3);
    p.high(0);
  } },
} satisfies Record<string, Drawing>;
const BARKS = [C.BARK, "#7a6146"];
