import * as C from "./colors";
import { flag, type Drawing } from "./built";
import { around, blobPoints, randomOf, see, tinted, type Pen } from "./pen";

/** The outline of a hull with its bow to the right: half as long, half as wide. */
const hull = (long: number, wide: number, stern = 0.72): number[] => [
  -long, -wide * stern, -long * 0.6, -wide * 0.95, 0, -wide, long * 0.5, -wide * 0.86, long * 0.82, -wide * 0.42, long * 1.04, 0,
  long * 0.82, wide * 0.42, long * 0.5, wide * 0.86, 0, wide, -long * 0.6, wide * 0.95, -long, wide * stern, -long * 1.03, 0,
];
/** The seams between the planks of a deck, along the ship. */
const deckLines = (p: Pen, long: number, wide: number, color = "#24130a") => {
  for (let y = -Math.floor((wide * 0.95) / PLANK) * PLANK; y <= wide * 0.95; y += PLANK) {
    const part = 1 - (Math.abs(y) / wide) ** 2 * 0.5;
    p.line([-long * 0.97, y, long * 0.86 * part, y], 0.6, see(color, 0.42));
  }
};
const cannon = (p: Pen, x: number, y: number, turn: number) => p.part(x, y, turn, 1, () => {
  p.high(2).box(-3, 0, 12, 9, C.DARK_WOOD).high(3).horn(-8, 0, 13, 0, 7.5, 5.4, "#3a3e44").high(0).oval(13, 0, 1.4, 2.5, "#101010").ball(-9, 0, 2, "#3a3e44");
});
/** A yard with its sail, seen from above: the wind blows the cloth forward, and only the top of it shows. */
const sail = (p: Pen, x: number, half: number, color: string) => {
  p.high(11).rod([x, -half, x, half], 3.6, C.DARK_WOOD);
  const edge: number[] = [];
  for (let i = 0; i <= 10; i++) edge.push(x + 3 + (1 - (-1 + i / 5) ** 2) * 12, (-1 + i / 5) * half * 0.94);
  p.high(9).smooth([x + 1, -half * 0.94, ...edge, x + 1, half * 0.94, x - 1, 0], color, 0.35).high(0);
  for (const v of [-0.5, 0, 0.5]) p.line([x + 2, v * half, x + 11, v * half], 0.8, see("#000000", 0.25));
};

const PLANK = 4;
/** Half the length and half the width of a galleon, and of its deck within the rail. */
const [LONG, WIDE, DECK_LONG, DECK_WIDE] = [118, 38, 111, 32.5];
interface ShipLook {
  hull: string;
  deck: string;
  /** How far it has fallen apart: weed grows on it and boards are gone. */
  old?: boolean;
}
const NEW_SHIP: ShipLook = { hull: "#6b4226", deck: "#9a6a3e" };
const OLD_SHIP: ShipLook = { hull: "#574534", deck: "#83705a", old: true };

/** The inside of the hull, that is seen where the deck is gone: planks far below, with the frames across them. */
const hold = (p: Pen, look: ShipLook) => {
  p.smooth(hull(LONG, WIDE), look.hull, 0.2).smooth(hull(DECK_LONG, DECK_WIDE), tinted(look.hull, 0.42), 0.1);
  deckLines(p, DECK_LONG, DECK_WIDE, "#000000");
  for (let x = -104; x <= 100; x += 13) p.rod([x, -DECK_WIDE * 0.93, x, DECK_WIDE * 0.93], 3, tinted(look.hull, 0.72));
  p.rod([-108, 0, 104, 0], 4, tinted(look.hull, 0.8));
};
/** A whole galleon from above, its bow to the right: a deck within a rail, a high deck at the stern with the wheel, a hatch and the feet of the masts. */
const galleon = (p: Pen, look: ShipLook, masts = true) => {
  const rail = tinted(look.hull, 1.18);
  p.high(9).rod([100, 0, 150, 0], 5, look.hull).smooth(hull(LONG, WIDE), look.hull, 0.24).high(0).smooth(hull(DECK_LONG, DECK_WIDE), look.deck, 0.1);
  deckLines(p, DECK_LONG, DECK_WIDE);
  // The butts of the planks: not all in one line.
  for (let i = 0; i < 26; i++) p.line([-100 + ((i * 47) % 180), -30 + ((i * 7) % 15) * PLANK, -100 + ((i * 47) % 180), -26 + ((i * 7) % 15) * PLANK], 0.6, see("#24130a", 0.5));
  // The high decks at both ends.
  p.high(6).smooth([-115, -26, -96, -33, -70, -34.5, -66, -34, -66, 34, -70, 34.5, -96, 33, -115, 26, -118, 0], tinted(look.deck, 0.86), 0.12).high(0);
  for (let y = -28; y <= 28; y += PLANK) p.line([-113, y, -68, y], 0.6, see("#24130a", 0.45));
  p.high(3).box(-67, 0, 3.4, 64, rail);
  p.high(5).smooth([70, -25, 82, -18, 100, -6, 106, 0, 100, 6, 82, 18, 70, 25, 68, 0], tinted(look.deck, 0.9), 0.12).high(0);
  for (let y = -16; y <= 16; y += PLANK) p.line([71, y, 100 - Math.abs(y) * 1.2, y], 0.6, see("#24130a", 0.45));
  p.high(3).rod([-113, -24, -113, 24], 3, rail);
  // The wheel, the stairs, the hatch with its grating, and the capstan.
  p.high(3).disc(-78, 0, 3, rail).rod([-78, -9, -78, 9], 1.6, C.PALE_WOOD).high(0);
  for (const s of [-1, 1]) for (let i = 0; i < 4; i++) p.box(-63 + i * 3, s * 22, 2.6, 13, tinted(look.deck, 1.08 - i * 0.08), 0, 0.05);
  p.high(2).box(6, 0, 30, 22, rail).high(0).box(6, 0, 25, 17, "#1a110b", 0, 0.05);
  for (let x = -4; x <= 16; x += 4) p.line([x, -8, x, 8], 1, tinted(look.hull, 0.9));
  for (const y of [-4, 0, 4]) p.line([-6, y, 18, y], 1, tinted(look.hull, 0.9));
  p.high(4).disc(56, 0, 5.5, rail).high(0);
  around(6, (a) => p.line([56, 0, 56 + Math.cos(a) * 8.5, Math.sin(a) * 8.5], 1.4, rail));
  for (const x of [-34, 34]) for (const s of [-1, 1]) cannon(p, x, s * 24, (s * Math.PI) / 2);
  if (masts) for (const x of [-34, 36]) p.high(4).disc(x, 0, 6.5, tinted(look.hull, 1.1)).high(0).disc(x, 0, 4.2, C.PALE_WOOD).disc(x, 0, 1.6, tinted(look.hull, 1.1));
  if (look.old) {
    for (const [x, y, w] of [[-20, -14, 15], [22, 18, 19], [-46, 12, 12], [44, -13, 11]]) p.box(x, y, w, PLANK, "#1a110b", 0, 0.05), p.box(x + 5, y + PLANK, w, PLANK, "#1a110b", 0, 0.05);
    for (const [x, y, r] of [[-88, -22, 9], [-14, 26, 7], [30, -27, 8], [76, 8, 7]]) p.high(1).leaves(x, y, r, C.MOSS, Math.abs(x) + 5).high(0);
  }
};
/** Where planks along the ship broke off: every one somewhere else, further along some boards than others. `at` is where, `side` what is kept: 1 the bow. */
const breakLine = (at: number, side: 1 | -1, seed: number, wild: number): number[] => {
  const random = randomOf(seed);
  const points: number[] = [];
  for (let y = -48; y < 48; y += PLANK) {
    const x = at + (Math.sin(y * 0.09 + seed) * 0.6 + Math.sin(y * 0.23 + seed * 2) * 0.4) * wild + (random() - 0.5) * wild * 1.1;
    // Splinters: the end of a plank is not straight either.
    points.push(x, y, x + (random() - 0.5) * 5, y + PLANK * 0.45, x + (random() - 0.5) * 4, y + PLANK * 0.98);
  }
  // On the other side just around the ship: it is narrow at the bow, where only the bowsprit sticks out.
  const [far, half, shoulder] = side > 0 ? [162, 8, 92] : [-126, 44, -126];
  return [far, -half, shoulder, -47, at, -48, ...points, at, 48, shoulder, 47, far, half];
};
/** One half of a galleon that broke in two: the whole ship, of which only this side is left. The hull goes on a little further than the deck. */
const half = (p: Pen, look: ShipLook, side: 1 | -1) => {
  // Its middle comes to the middle of the drawing; the other side is not drawn.
  p.part(-side * 58, 0, 0, 1, () => {
    p.within(breakLine(-side * 6, side, 5, 9), () => { p.high(7); hold(p, look); p.high(0); });
    p.within(breakLine(side * 12, side, side > 0 ? 9 : 14, 11), () => galleon(p, look));
  });
};

export const SEA: Record<string, Drawing> = {
  // The ship of the pirates: black sails, cannons on both sides, and their flag at the stern.
  pirateShip: { reach: 168, draw: (p) => {
    p.glow(0, 0, 160, "#0a3f6d", 0.35);
    galleon(p, { hull: "#4a2f1d", deck: "#8f6238" }, false);
    sail(p, -34, 47, "#26232a"), sail(p, 36, 50, "#201d24");
    for (const x of [-34, 36]) p.high(12).ball(x, 0, 6.5, C.WOOD).high(0).disc(x, 0, 3.4, C.DARK_WOOD);
    flag(p, -114, 0, -32, "#1f1d22");
    p.high(0);
  } },
  // A merchant that sank up to its deck: the water of the harbour lies over the low side.
  sunkenShip: { reach: 172, draw: (p) => {
    p.glow(0, 0, 140, "#0e4f99", 0.35);
    p.faint(0.9, () => galleon(p, OLD_SHIP));
    p.high(8).rod([-70, 6, 22, -42], 7, C.GREY_WOOD).rod([-24, -40, -4, -2], 3.6, C.GREY_WOOD).high(3);
    p.smooth([-22, -36, 4, -34, 22, -26, 30, -6, 14, -10, 8, 6, 0, -8, -8, 2], "#c9c3ae", 0.3).high(0);
    // The side that lies deepest fades into the sea.
    for (const [x, y, r] of [[-124, -4, 50], [-100, 26, 48], [-62, 40, 50], [-20, 46, 48], [24, 48, 46], [66, 44, 44], [104, 30, 38]]) p.glow(x, y, r, "#3f9fdc", 1);
  } },
  // Half of a ship that broke in two, with its bow to the right, and the other half: the stern with its high deck. 1 lies there for long.
  wreckBow: { reach: 104, draw: (p, look) => half(p, look === 1 ? OLD_SHIP : NEW_SHIP, 1) },
  wreckStern: { reach: 100, draw: (p, look) => half(p, look === 1 ? OLD_SHIP : NEW_SHIP, -1) },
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
  // 5 lies upside down on the sand: something moves under it.
  rowboat: { reach: 48, draw: (p, look) => {
    if (look === 5) {
      p.glow(0, 2, 44, "#5a4526", 0.45).high(8).smooth(hull(36, 15, 0.8), "#7a5230", 0.35).high(0);
      for (const y of [-9, -4.5, 4.5, 9]) p.line([-30, y * 0.8, 0, y * 1.15, 26, y * 0.6], 0.9, see("#2c1a0c", 0.6));
      p.high(2).rod([-33, 0, 35, 0], 3, "#a87a4c").high(0);
      for (const [x, y] of [[-20, 6], [6, -8], [15, 5]]) p.ball(x, y, 1.8, "#e9e2cf");
      p.blob(-7, 9, 6, 3, C.MOSS, 4, 0.3);
      // The tips of two claws stick out.
      for (const y of [-4, 4]) p.high(1).horn(35, y, 44, y * 1.5, 5, 1.5, "#e8734a", y * 0.4).high(0);
      return;
    }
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
  // What lives in the shallow water between the rocks: anemones, starfish, urchins, shells and weed.
  seaLife: { reach: 42, draw: (p, look) => {
    const random = randomOf(look + 5);
    for (let i = 0; i < 11; i++) {
      const [a, far] = [random() * 7, 0.45 + random() * 0.5];
      const [x, y] = [Math.cos(a) * 34 * far, Math.sin(a) * 26 * far];
      const kind = i % 5;
      if (kind === 0) around(9, (b) => p.line([x, y, x + Math.cos(b) * 5, y + Math.sin(b) * 5], 1.5, ["#e86aa0", "#8adf7c", "#f5a05a"][i % 3])), p.ball(x, y, 2, "#ffe0ef");
      if (kind === 1) around(5, (b) => p.horn(x, y, x + Math.cos(b) * 6, y + Math.sin(b) * 6, 3.6, 1.2, i % 2 ? "#e2663a" : "#d43f5c")), p.ball(x, y, 1.7, "#f2955c");
      if (kind === 2) p.ball(x, y, 2.6, "#2f2a4a");
      if (kind === 3) p.oval(x, y, 3.2, 2.2, "#f0e3cf", a);
      if (kind === 4) around(5, (b) => p.line([x, y, x + Math.cos(b) * 4, y + Math.sin(b) * 4, x + Math.cos(b + 0.7) * 6, y + Math.sin(b + 0.7) * 6], 1.5, "#3e8f4a"));
    }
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
    // The foam around it, over whatever water it stands in.
    for (const [r, width, alpha] of [[31, 5, 0.3], [27, 3, 0.75]]) p.line([...blobPoints(0, 2, r, r * 0.86, look + 4, 0.1), ...blobPoints(0, 2, r, r * 0.86, look + 4, 0.1).slice(0, 2)], width, see("#ebf7fc", alpha));
    p.high(8).rock(-2, -1, 22, "#4c5058", look + 11).high(5).rock(13, 10, 11, "#565b63", look + 12).rock(-15, 11, 8, "#454950", look + 13).high(0);
  } },
  // An arm of the kraken that rises from the deep.
  tentacle: { reach: 62, draw: (p, look) => {
    for (const [r, width, alpha] of [[17, 4, 0.35], [13, 2.4, 0.8]]) p.line([...blobPoints(-26, 10, r, r * 0.85, 4, 0.1), ...blobPoints(-26, 10, r, r * 0.85, 4, 0.1).slice(0, 2)], width, see("#ebf7fc", alpha));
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
    p.glow(0, 0, 185, "#0e4f99", 1).glow(0, 0, 160, "#0a3a75", 0.9).glow(0, 0, 105, "#05204a", 0.9).glow(0, 0, 55, "#020b1c", 0.95);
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

  // A hole in the ground with the sand beside it and a shovel.
  digSite: { reach: 48, draw: (p, look) => {
    const soil = look === 1 ? "#6b4f34" : "#d3b678";
    p.of(look === 1 ? "ground" : "sand").high(4).blob(22, 14, 19, 13, tinted(soil, 1.05), 5, 0.2).of().high(0).dots(22, 14, 13, 30, 1, [tinted(soil, 0.75), tinted(soil, 1.25)], 4);
    p.blob(-8, -4, 23, 17, tinted(soil, 0.62), 7, 0.12).blob(-7, -3, 17, 12, "#2c1f14", 8, 0.12, 0.05);
    p.high(5).rod([20, 18, 34, -16], 2.8, C.PALE_WOOD).poly([14, 16, 24, 19, 20, 31, 13, 28], C.STEEL).high(0);
  } },
};
