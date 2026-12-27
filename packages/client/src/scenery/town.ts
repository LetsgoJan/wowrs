import type { LandmarkType } from "@prymoris/shared";
import { BUILT, YARD, type Drawing } from "./built";
import * as C from "./colors";
import { around, see, tinted, type Pen } from "./pen";

/** The looks of the market stalls: the colors of the awning, and what is for sale on the table. */
const STALLS: readonly { awning: string; stripes: string; goods: (p: Pen) => void }[] = [
  // Fruit: apples and pears.
  { awning: "#c0392b", stripes: "#f3ead0", goods: (p) => { for (let i = 0; i < 12; i++) p.ball(-15 + (i % 6) * 6, 13 + Math.floor(i / 6) * 4.6, 2.5, ["#d84315", "#9ccc65", "#fdd835"][Math.floor(i / 2) % 3]); } },
  // Fish on a bed of ice.
  { awning: "#1f5fa8", stripes: "#e8eef5", goods: (p) => { p.box(0, 15, 34, 9, "#dbeef7"); for (const x of [-11, 0, 11]) p.smooth([x - 5, 15, x - 1, 12.6, x + 3, 14, x + 6, 12, x + 6, 18, x + 3, 16, x - 1, 17.4], "#90a4ae", 0.35); } },
  // Rolls of cloth.
  { awning: "#6a1b9a", stripes: "#f1e4f7", goods: (p) => ["#ef6c00", "#00897b", "#fbc02d", "#c2185b", "#3f6db0"].forEach((c, i) => p.box(-14 + i * 7, 15, 5.4, 10, c, 0, 0.35)) },
  // Pots and jugs.
  { awning: "#2e7d32", stripes: "#f2e9a0", goods: (p) => { for (const [x, r] of [[-12, 4], [-2, 5], [8, 3.4], [15, 4]]) p.ball(x, 15, r, "#b5653a").disc(x, 15, r * 0.5, "#4a2517"); } },
  // Bread and cheese.
  { awning: "#e08a1e", stripes: "#fff3d6", goods: (p) => { p.oval(-12, 15, 6.4, 3.4, "#c8913f").oval(0, 15, 4.2, 4, "#d9a55a").poly([6, 12, 17, 15, 6, 19], "#f6d55c"); for (const x of [-15, -12, -9]) p.line([x, 13, x + 1.4, 16], 0.7, "#8a5a22"); } },
  // Flowers in buckets.
  { awning: "#ad1457", stripes: "#fde4ec", goods: (p) => { for (const [x, c] of [[-12, "#ffeb3b"], [0, "#e91e63"], [12, "#ffffff"]] as const) { p.disc(x, 15, 4.6, "#6d8a96"); around(6, (a) => p.ball(x + Math.cos(a) * 2.8, 14.6 + Math.sin(a) * 2.8, 1.7, c)); p.ball(x, 14.6, 1.6, "#6fae4c"); } } },
];

/** The landmarks of the starter town: how big their drawing is for the radius they have in the rules, and the drawing. */
export const LANDMARK_DRAWINGS: Record<LandmarkType, Drawing & { radius: number }> = {
  // Two basins of stone, a big one and a small one on a pillar, with a spout; the water moves.
  fountain: { radius: 48, reach: 60, draw: (p) => {
    p.high(6).disc(0, 0, 48, "#a39d92").high(0);
    around(20, (a) => p.line([Math.cos(a) * 40, Math.sin(a) * 40, Math.cos(a) * 48, Math.sin(a) * 48], 0.9, see("#453f36", 0.6)));
    p.disc(0, 0, 40, "#6f6a61").disc(0, 0, 38.5, "#2f7fb8", 0.3).glow(-8, -8, 34, "#8fd4f5", 0.7);
    for (const [r, from] of [[33, 0.4], [26, 2.2], [30, 4]]) p.line([...Array(7)].flatMap((_, i) => [Math.cos(from + i * 0.13) * r, Math.sin(from + i * 0.13) * r]), 1.2, see("#ffffff", 0.55));
    around(4, (a) => p.high(5).ball(Math.cos(a) * 44, Math.sin(a) * 44, 5, "#c5bfb2"), Math.PI / 4);
    p.high(9).disc(0, 0, 17, "#c1bbae", 0.3).high(0).disc(0, 0, 13, "#4f9fd2").glow(-2, -2, 12, "#d3f0ff", 0.8).high(4).ball(0, 0, 4.6, "#d9d4c8").high(0);
  } },
  well: { ...YARD.well, radius: 21 },
  marketStall: { radius: 24, reach: 42, draw: (p, look) => {
    const { awning, stripes, goods } = STALLS[look % STALLS.length];
    p.high(4).planks(0, 14, 44, 14, C.WOOD, 2, look + 1).high(1);
    goods(p);
    p.high(9).box(0, -7, 54, 27, tinted(awning, 0.8)).high(0);
    for (let i = 0; i < 6; i++) {
      const [x, color] = [-22.5 + i * 9, i % 2 ? stripes : awning];
      p.poly([x - 4.5, -20.5, x + 4.5, -20.5, x + 4.5, -8, x - 4.5, -8], tinted(color, 0.86), 0.08).poly([x - 4.5, -8, x + 4.5, -8, x + 4.5, 5, x, 8.5, x - 4.5, 5], color, 0.1);
    }
    p.line([-27, -8, 27, -8], 1, see("#000000", 0.3)).high(4).box(-27, 16, 9, 9, C.PALE_WOOD, 0.1).high(0);
  } },
  lighthouse: { ...BUILT.lighthouse, radius: 50 },
  campfire: { ...YARD.campfire, radius: 19 },
  signpost: { radius: 11, reach: 30, draw: (p) => {
    p.high(7).poly([-12, -4.4, 17, -4.4, 23, 0, 17, 4.4, -12, 4.4], C.PALE_WOOD).high(0).line([-6, -1, 13, -1], 1, C.DARK_WOOD).line([-4, 1.6, 8, 1.6], 0.8, C.DARK_WOOD).high(4).ball(-7, 0, 4, C.DARK_WOOD).high(0);
  } },
};
