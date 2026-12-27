import * as C from "./colors";
import type { Drawing } from "./built";
import { around, blobPoints, randomOf, see, tinted, type Pen } from "./pen";

/** Bare branches that split, from a trunk in the middle. */
const branches = (p: Pen, reach: number, count: number, color: string, seed: number, thick: number) => {
  const random = randomOf(seed);
  around(count, (a) => {
    const long = reach * (0.72 + random() * 0.28);
    const b = a + (random() - 0.5) * 0.5;
    const [x, y] = [Math.cos(b) * long * 0.58, Math.sin(b) * long * 0.58];
    p.high(10).horn(0, 0, x, y, thick, thick * 0.5, color, (random() - 0.5) * 12);
    for (const turn of [-0.55, 0.45]) {
      const c = b + turn * (0.7 + random() * 0.6);
      const far = long * (0.38 + random() * 0.14);
      const [u, v] = [x + Math.cos(c) * far, y + Math.sin(c) * far];
      p.high(8).horn(x, y, u, v, thick * 0.5, thick * 0.14, color, (random() - 0.5) * 9);
      p.high(5).horn((x + u) / 2, (y + v) / 2, (x + u) / 2 + Math.cos(c + turn) * far * 0.5, (y + v) / 2 + Math.sin(c + turn) * far * 0.5, thick * 0.26, 0.8, color);
    }
  }, random() * 3);
  p.high(6).blob(0, 0, thick * 0.85, thick * 0.85, tinted(color, 1.1), seed, 0.1).high(0);
};
const LEAVES = [C.LEAF, "#5f9b3c", "#38703a", "#8fae42", "#c98a32", "#b5bf6a", "#d3dfe6"];
/** A mushroom from above: a shaded cap with spots. */
const cap = (p: Pen, x: number, y: number, r: number, color: string, seed: number) => {
  const random = randomOf(seed);
  p.high(r * 0.32).disc(x, y, r, tinted(color, 0.72)).high(0).ball(x, y, r * 0.97, color);
  around(14, (a) => p.line([x + Math.cos(a) * r * 0.86, y + Math.sin(a) * r * 0.86, x + Math.cos(a) * r * 0.97, y + Math.sin(a) * r * 0.97], Math.max(0.5, r * 0.03), see("#1c0f10", 0.35)));
  if (r < 5) return;
  p.disc(x - r * 0.12, y - r * 0.12, r * 0.17, "#f7efd9");
  around(6, (a, i) => p.oval(x + Math.cos(a) * r * 0.45, y + Math.sin(a) * r * 0.45, r * (0.1 + random() * 0.08), r * (0.08 + random() * 0.06), "#f7efd9", i), random() * 3);
  around(8, (a) => p.disc(x + Math.cos(a) * r * 0.78, y + Math.sin(a) * r * 0.78, r * (0.05 + random() * 0.05), "#efe5cb"), random() * 3);
};
const CAPS = ["#c23f36", "#7d55bd", "#d98a35", "#3f9a9a", "#d7c4a0"];
const web = (p: Pen, r: number, seed: number) => {
  const random = randomOf(seed);
  const spokes = Array.from({ length: 11 }, (_, i) => ({ a: ((i + random() * 0.5) / 11) * Math.PI * 2, r: r * (0.8 + random() * 0.2) }));
  p.faint(0.9, () => {
    for (const s of spokes) p.line([0, 0, Math.cos(s.a) * s.r, Math.sin(s.a) * s.r], 0.9, see("#f3f7f9", 0.85));
    for (let k = 1; k <= 8; k++) {
      const part = k / 8.6;
      for (let i = 0; i < 11; i++) {
        const [s, t] = [spokes[i], spokes[(i + 1) % 11]];
        const mid = (s.a + (t.a < s.a ? t.a + Math.PI * 2 : t.a)) / 2;
        const far = ((s.r + t.r) / 2) * part * 0.84;
        p.line([Math.cos(s.a) * s.r * part, Math.sin(s.a) * s.r * part, Math.cos(mid) * far, Math.sin(mid) * far, Math.cos(t.a) * t.r * part, Math.sin(t.a) * t.r * part], 0.6, see("#f3f7f9", 0.7));
      }
    }
  });
  for (let i = 0; i < 7; i++) {
    const s = spokes[(i * 3) % 11];
    const far = s.r * (0.3 + random() * 0.5);
    p.ball(Math.cos(s.a) * far, Math.sin(s.a) * far, 1.1, "#ffffff");
  }
};
const cocoon = (p: Pen, x: number, y: number, long: number, turn: number) => p.part(x, y, turn, long / 20, () => {
  p.high(5).smooth([-20, 0, -13, -8, 0, -10, 13, -7, 20, 0, 13, 7, 0, 10, -13, 8], "#dfe3e2", 0.32).high(0);
  for (let i = -2; i <= 2; i++) p.line([i * 6 - 3, -9 + Math.abs(i) * 1.6, i * 6 + 2, 0, i * 6 - 2, 9 - Math.abs(i) * 1.6], 0.9, see("#8d9698", 0.7));
});
const shard = (p: Pen, x: number, y: number, long: number, wide: number, a: number, color: string) => p.part(x, y, a, 1, () => {
  p.high(7).poly([0, -wide / 2, long * 0.74, -wide * 0.42, long, 0, long * 0.74, wide * 0.42, 0, wide / 2], tinted(color, 0.8), 0.2).high(0);
  p.poly([0, -wide / 2, long * 0.74, -wide * 0.42, long, 0, 0, 0], tinted(color, 1.3), 0.15).line([long * 0.12, -wide * 0.2, long * 0.66, -wide * 0.18], wide * 0.09, see("#ffffff", 0.75));
});
const CRYSTALS = [["#6fbdf0", "#a98be8", "#8fe0f5"], ["#b18be0", "#e09be8", "#7f8df0"], ["#6fe0c0", "#6fbdf0", "#b8f5d8"], ["#4b3f66", "#34294a", "#5c4c80"], ["#c9f0ff", "#9fd4ee", "#e6f9ff"]];
const egg = (p: Pen, x: number, y: number, r: number, color: string, turn = 0.4) => p.part(x, y, turn, r / 10, () => {
  p.high(5).smooth([-9, -7, 0, -9.5, 10, -6, 13, 0, 10, 6, 0, 9.5, -9, 7, -11.5, 0], color, 0.38).high(0);
  for (const [u, v, s] of [[-3, -3, 1.5], [3, 2, 1.8], [6, -3, 1.1], [-5, 3, 1.1]]) p.oval(u, v, s, s * 0.8, tinted(color, 0.62));
});
/** Branches woven into a ring. */
const wovenRing = (p: Pen, r: number, wide: number, color: string, seed: number, count = 70) => {
  const random = randomOf(seed);
  p.high(4).disc(0, 0, r, tinted(color, 0.45)).high(0);
  for (let i = 0; i < count; i++) {
    const a = random() * Math.PI * 2;
    const out = r - random() * wide;
    const long = 13 + random() * 16;
    const lean = a + Math.PI / 2 + (random() - 0.5) * 0.9;
    const [x, y] = [Math.cos(a) * out, Math.sin(a) * out];
    p.high(3).rod([x - (Math.cos(lean) * long) / 2, y - (Math.sin(lean) * long) / 2, x + (Math.cos(lean) * long) / 2, y + (Math.sin(lean) * long) / 2], 2.6 + random() * 2, tinted(color, 0.75 + random() * 0.55));
  }
  p.high(0);
};
const feather = (p: Pen, x: number, y: number, long: number, turn: number, color: string) => p.part(x, y, turn, long / 24, () => {
  p.high(1).smooth([-12, 0, -4, -4.6, 7, -4, 13, 0, 7, 3.4, -4, 4], color, 0.25).high(0).line([-15, 0, 12, 0], 0.9, "#f4ecd8");
});

export const WILD: Record<string, Drawing> = {
  // A round tree. The look is its leaves (see LEAVES).
  tree: { reach: 52, draw: (p, look) => p.high(8).leaves(0, 0, 34, LEAVES[look % LEAVES.length], look + 21, 0.27).high(0) && undefined },
  // The oak on the plain: great roots, a crown in three layers, and a swing under it.
  oak: { reach: 150, draw: (p) => {
    p.glow(6, 8, 140, "#14210f", 0.55);
    around(9, (a, i) => p.high(3).horn(Math.cos(a) * 34, Math.sin(a) * 34, Math.cos(a) * (112 + (i % 3) * 10), Math.sin(a) * (112 + (i % 3) * 10), 21, 3, "#6a4d30", i % 2 ? 13 : -13), 0.25);
    p.high(12).leaves(0, 0, 97, "#38702c", 4, 0.2).high(8).leaves(-26, -22, 52, "#4b8a35", 7, 0.24).leaves(34, -14, 44, "#457f31", 8, 0.25).leaves(4, 34, 48, "#427b30", 9, 0.25).high(5).leaves(-4, -6, 36, "#6aa844", 10, 0.28).high(0);
  } },
  // Without leaves. 0 grey, 1 burnt with embers, 2 pale, 3 big and black.
  deadTree: { reach: 104, draw: (p, look) => {
    const color = ["#6f6250", C.CHAR, "#a39883", "#3e3026"][look % 4];
    const big = look === 3;
    around(6, (a) => p.high(2).horn(0, 0, Math.cos(a) * (big ? 44 : 26), Math.sin(a) * (big ? 44 : 26), big ? 20 : 12, 2, tinted(color, 0.85), 5), 0.5);
    branches(p, big ? 94 : 56, big ? 7 : 6, color, look + 5, big ? 24 : 13);
    if (look === 1) p.dots(0, 0, 28, 16, 1.4, ["#ff8a24", "#ffc04a", "#e2501a"], 5).glow(0, 0, 16, C.FIRE, 0.5);
  } },
  palm: { reach: 62, draw: (p, look) => {
    p.high(3).horn(-20, 26, 0, 0, 9, 6, "#96794f", look % 2 ? 7 : -7);
    around(9, (a, i) => {
      const long = 40 + (i % 3) * 5;
      const b = a + (i % 2) * 0.12;
      const [x, y, nx, ny] = [Math.cos(b), Math.sin(b), -Math.sin(b), Math.cos(b)];
      const leaf: number[] = [0, 0];
      for (let k = 1; k <= 5; k++) leaf.push(x * long * (k / 5.4) + nx * (k % 2 ? 7.5 : 4) * (1 - k / 8), y * long * (k / 5.4) + ny * (k % 2 ? 7.5 : 4) * (1 - k / 8));
      leaf.push(x * long, y * long);
      for (let k = 5; k >= 1; k--) leaf.push(x * long * (k / 5.4) - nx * (k % 2 ? 7.5 : 4) * (1 - k / 8), y * long * (k / 5.4) - ny * (k % 2 ? 7.5 : 4) * (1 - k / 8));
      p.high(9).poly(leaf, i % 2 ? "#4f8f3a" : "#69a845", 0.3).high(0).line([0, 0, x * long * 0.95, y * long * 0.95], 1.1, "#b9d27a");
    }, look);
    for (const [x, y] of [[4, 3], [-4, 2], [0, -4]]) p.high(3).ball(x, y, 4, "#6b4526");
    p.high(0);
  } },
  bush: { reach: 30, draw: (p, look) => {
    p.high(4).leaves(0, 0, 19, LEAVES[look % LEAVES.length], look + 31, 0.34).high(0);
    if (look === 1) p.dots(0, 0, 13, 12, 1.7, [C.RED, "#e0596b"], 4);
  } },
  // Flowers in the grass. 0 all colors, 1 white and blue, 2 red.
  flowers: { reach: 42, draw: (p, look) => {
    const random = randomOf(look + 41);
    const colors = [["#f5f0e8", "#f7d154", "#e8596b", "#a98be8"], ["#f5f0e8", "#7fb3f0", "#c9dcff"], ["#d8483c", "#f7a13c"]][look % 3];
    for (let i = 0; i < 26; i++) {
      const [a, far] = [random() * 7, Math.sqrt(random()) * 36];
      const [x, y, c] = [Math.cos(a) * far, Math.sin(a) * far, colors[i % colors.length]];
      p.line([x, y + 3, x - 1.5, y - 1], 0.8, "#3d7a30");
      around(5, (b) => p.disc(x + Math.cos(b) * 1.7, y + Math.sin(b) * 1.7, 1.25, c));
      p.disc(x, y, 0.9, "#e0a52a");
    }
  } },
  // One great mushroom with small ones at its foot. The look is its color (see CAPS).
  mushroom: { reach: 64, draw: (p, look) => {
    p.glow(0, 4, 60, "#141c10", 0.5);
    cap(p, 0, 0, 38, CAPS[look % CAPS.length], look + 3);
    cap(p, 33, 25, 12, CAPS[(look + 1) % CAPS.length], look + 4), cap(p, 41, 9, 6.5, CAPS[look % CAPS.length], look + 5), cap(p, -30, 32, 9, CAPS[(look + 2) % CAPS.length], look + 6);
  } },
  mushrooms: { reach: 34, draw: (p, look) => {
    for (const [x, y, r] of [[-12, -6, 9], [6, -11, 6.5], [11, 6, 10.5], [-6, 11, 6], [-19, 8, 4.4], [20, -7, 4.2], [2, 1, 4]]) cap(p, x, y, r, CAPS[(look + (r > 8 ? 0 : 1)) % CAPS.length], x + 60);
  } },
  // Mushrooms in a circle, with something in the middle that is not from here.
  mushroomRing: { reach: 62, draw: (p) => {
    p.glow(0, 0, 58, "#9b5ce0", 0.55).glow(0, 0, 26, "#d9b0ff", 0.6);
    around(13, (a, i) => cap(p, Math.cos(a) * 45, Math.sin(a) * 45, 5 + (i % 3) * 1.8, CAPS[i % 2 ? 0 : 4], i));
  } },
  // A tree so thick that a path goes through it: it fell long ago, and is hollow. 300 long.
  giantTrunk: { reach: 190, draw: (p) => {
    p.glow(0, 0, 170, "#15180d", 0.4);
    for (const [y1, x2, y2, bend] of [[-30, -182, -62, 12], [-14, -186, -22, -8], [14, -184, 26, 8], [30, -176, 64, -12]]) p.high(6).horn(-128, y1, x2, y2, 23, 4, "#5e462c", bend);
    for (const s of [-1, 1]) {
      p.high(12).smooth([-140, s * 34, -96, s * 47, 0, s * 44, 92, s * 41, 142, s * 36, 142, s * 36, 140, s * 17, 140, s * 17, 60, s * 20, -30, s * 19, -138, s * 21, -138, s * 21], s < 0 ? "#7a5c3b" : "#5f472d", 0.24).high(0);
      for (let i = 0; i < 12; i++) p.line([-128 + i * 22, s * (27 + (i % 3) * 5), -112 + i * 22, s * (28 + (i % 4) * 4), -100 + i * 22, s * (26 + (i % 3) * 6)], 1.3, see("#1d130a", 0.5));
    }
    for (const [x, s] of [[-64, -1], [30, 1], [92, -1]]) p.high(9).horn(x, s * 40, x + 22, s * 82, 17, 6, "#6b5033", 6).horn(x + 14, s * 62, x + 38, s * 72, 8, 2, "#6b5033");
    p.high(4);
    for (const [x, y, r] of [[-108, -38, 14], [-20, -35, 17], [70, -34, 13], [-76, 34, 15], [4, 36, 13], [112, 32, 15]]) p.leaves(x, y, r, C.MOSS, x + 130);
    for (const [x, y] of [[-46, -44], [-36, -48], [48, 40], [58, 44]]) cap(p, x, y, 6, "#d98a35", x + 90);
    p.high(0);
  } },
  web: { reach: 92, draw: (p, look) => web(p, 88, look + 3) },
  cocoons: { reach: 40, draw: (p, look) => {
    web(p, 36, look + 13);
    cocoon(p, -8, -6, 17, 0.5 + look), cocoon(p, 12, 9, 13, 2.2 + look);
  } },
  eggSacs: { reach: 34, draw: (p) => {
    web(p, 32, 8);
    for (const [x, y, r] of [[-8, -4, 8], [6, -9, 6.5], [9, 7, 8.5], [-5, 11, 6]]) p.high(4).ball(x, y, r, "#e4ded0").high(0).dots(x, y, r * 0.6, 7, 0.9, ["#9a8f7c"], x + 20);
  } },
  boulder: { reach: 52, draw: (p, look) => {
    const color = ["#8f887c", "#6b625c", "#9aa3ab", "#b59d72", "#4c5058"][look % 5];
    p.high(9).rock(-2, -2, 31, color, look + 3, 0.88).high(5).rock(25, 18, 12, color, look + 6).rock(-24, 20, 9, color, look + 9).high(0);
    if (look === 0) p.high(1).leaves(-14, -12, 9, C.MOSS, 3).high(0);
    if (look === 2) p.of("snow").blob(-8, -9, 17, 12, C.SNOW, 5, 0.2).of();
  } },
  // Small stones on the ground around something.
  pebbles: { reach: 46, draw: (p, look) => {
    const random = randomOf(look + 91);
    for (let i = 0; i < 16; i++) p.high(1.5).rock((random() - 0.5) * 66, (random() - 0.5) * 54, 2.2 + random() * 3, ["#8f887c", "#5a504b", "#b8c3cb", "#c0ab80"][look % 4], i);
    p.high(0);
  } },
  // Crystals that grow out of one stone. The look is their colors (see CRYSTALS); 3 is obsidian, 4 is ice.
  crystals: { reach: 76, draw: (p, look) => {
    const colors = CRYSTALS[look % CRYSTALS.length];
    const random = randomOf(look + 14);
    if (look !== 3) p.glow(0, 0, 74, colors[0], 0.5);
    p.high(4).rock(0, 0, 24, look === 3 ? "#2f2a33" : look === 4 ? "#a9c4d2" : "#6f6a75", look + 3).high(0);
    around(9, (a, i) => shard(p, Math.cos(a) * 9, Math.sin(a) * 9, 33 + random() * 26, 12 + random() * 5, a + (random() - 0.5) * 0.4, colors[i % 3]), random() * 3);
    around(5, (a, i) => shard(p, 0, 0, 20 + random() * 9, 11, a + 0.3, colors[(i + 1) % 3]), random() * 3);
    p.ball(-1, -1, 5, tinted(colors[2], 1.2));
  } },
  crystalShards: { reach: 34, draw: (p, look) => {
    const colors = CRYSTALS[look % CRYSTALS.length];
    if (look !== 3) p.glow(0, 0, 30, colors[0], 0.35);
    for (const [x, y, long, a] of [[-8, 4, 20, -2.4], [2, -2, 26, -1.1], [5, 6, 18, 0.4], [-3, 9, 15, 2]]) shard(p, x, y, long, 8, a, colors[(long + x + 8) % 3]);
  } },
  // A pool in the ground: 2 mud, 3 water in a hole in the ice.
  pool: { reach: 62, draw: (p, look) => {
    p.of(look === 3 ? "ice" : "ground").high(0).blob(0, 0, 54, 45, look === 3 ? "#e8f5fa" : "#6b5130", look + 6, 0.13, 0.08).of();
    if (look === 3) p.pool(blobPoints(0, 0, 45, 36, look + 6, 0.13), "water");
    // Wet mud, in the color of the mudflats but without their little streams.
    else p.of("ground").blob(0, 0, 46, 37, "#6b5947", look + 6, 0.13, 0.05).blob(1, 1, 41, 32, "#7d6a57", look + 8, 0.16, 0.1).of().glow(-14, -12, 20, "#b3a593", 0.4).glow(16, 12, 16, "#b3a593", 0.3);
    if (look === 2) for (const [x, y, s] of [[-15, -5, 4], [10, 10, 5], [18, -10, 3]]) p.disc(x, y, s, "#6d5a47", 0.3).disc(x, y, s * 0.6, "#8a7763", 0.3);
  } },
  // The stones around the hot spring, which itself is water of the map; its steam moves.
  spring: { reach: 128, draw: (p) => {
    around(19, (a, i) => { if (i % 6 !== 0) p.high(5).rock(Math.cos(a) * (103 + (i % 4) * 3), Math.sin(a) * (87 + (i % 3) * 4), 11 + ((i * 5) % 4) * 2.2, ["#8f8a80", "#9a958b", "#7f7b73"][i % 3], i + 3, 0.9); });
    p.high(0);
  } },
  // A low hill of sulfur with a hole of boiling water; it spouts (see moving.ts).
  geyser: { reach: 56, draw: (p, look) => {
    // What the water left behind around the hole, in tongues that run down from it.
    p.glow(0, 0, 44, "#d8c65a", 0.6).of("rock").high(2);
    const crust: number[] = [];
    const random = randomOf(look + 33);
    around(22, (a, i) => { const r = i % 2 ? 15 + random() * 6 : 21 + random() * 12; crust.push(Math.cos(a) * r, Math.sin(a) * r * 0.9); });
    p.smooth(crust, "#b7a35c", 0.16).high(0).of();
    around(9, (a, i) => p.line([Math.cos(a) * 9, Math.sin(a) * 8, Math.cos(a + 0.12) * (17 + (i % 3) * 3), Math.sin(a + 0.12) * (15 + (i % 3) * 3)], 1.6, see(i % 2 ? "#c9822f" : "#efe6b4", 0.55)));
    p.blob(-1, -1, 9, 7.4, "#33291c", look + 7, 0.24, 0.1).glow(0, 0.6, 6.5, "#63c3dc", 0.85);
  } },
  // A nest of branches. 0 of the storm (feathers, blue eggs), 1 of fire, 2 of a crocodile.
  nest: { reach: 160, draw: (p, look) => {
    const r = 136;
    wovenRing(p, r, 42, look === 1 ? "#5e3a22" : "#87683f", look + 3, 190);
    p.high(0).disc(0, 0, r - 40, look === 1 ? "#3b1c12" : "#6d5535");
    if (look === 1) p.glow(0, 0, 118, "#ff6a1c", 0.8).glow(0, 0, 60, "#ffd05a", 0.7);
    else {
      const random = randomOf(6);
      for (let i = 0; i < 60; i++) {
        const [a, far, b] = [random() * 7, Math.sqrt(random()) * 88, random() * 7];
        p.line([Math.cos(a) * far, Math.sin(a) * far, Math.cos(a) * far + Math.cos(b) * 15, Math.sin(a) * far + Math.sin(b) * 15], 1.6, see(i % 2 ? "#b8955c" : "#4a3820", 0.7));
      }
    }
    around(9, (a, i) => feather(p, Math.cos(a) * (76 + (i % 3) * 22), Math.sin(a) * (76 + (i % 3) * 22), 30, a * 2.3, look === 1 ? ["#f4511e", "#ffb03a"][i % 2] : ["#dfe8f2", "#5f7fb8", "#f0d264"][i % 3]), 0.4);
    if (look === 0) egg(p, -72, -26, 13, "#b9d2ef"), egg(p, -58, -48, 12, "#a8c4e6", 1.2);
    if (look === 1) egg(p, -66, -30, 14, "#ffcf4a");
  } },
  // Eggs in a hollow with grass and sticks. 0 crocodile, 1 dragon, 2 spider colors.
  eggs: { reach: 44, draw: (p, look) => {
    wovenRing(p, 34, 13, look === 1 ? "#4b3329" : "#8a7a45", look + 23, 44);
    p.disc(0, 0, 22, look === 1 ? "#2c1b16" : "#5f5230");
    const color = ["#e8e2c8", "#a83a2c", "#cfd6a0"][look % 3];
    egg(p, -9, -4, 9, color), egg(p, 8, -7, 8.6, tinted(color, 0.92), 1.4), egg(p, 4, 9, 9, tinted(color, 1.06), 2.6);
  } },
  feathers: { reach: 40, draw: (p, look) => {
    for (const [x, y, a] of [[-18, -8, 0.4], [10, -16, 2.2], [16, 12, 4], [-8, 17, 5.4]]) feather(p, x, y, 26, a, [["#dfe8f2", "#5f7fb8"], ["#f4511e", "#ffb03a"], ["#2f2d35", "#45424e"]][look % 3][x > 0 ? 0 : 1]);
  } },
  // Burnt by lightning, or by a dragon.
  scorch: { reach: 62, draw: (p, look) => {
    p.glow(0, 0, 58, "#0d0a09", 0.85);
    around(9, (a, i) => p.line([Math.cos(a) * 8, Math.sin(a) * 8, Math.cos(a + 0.18) * 28, Math.sin(a + 0.18) * 28, Math.cos(a - 0.1) * (42 + (i % 3) * 7), Math.sin(a - 0.1) * (42 + (i % 3) * 7)], 2, see("#0d0a09", 0.7)));
    if (look === 1) p.dots(0, 0, 32, 26, 1.6, ["#ff8a24", "#ffc04a", "#e2501a"], 4);
    if (look === 2) p.glow(0, 0, 14, "#cfe4ff", 0.7);
  } },
  // Lava that shines through the cracks of the ground, 120 long.
  lavaCracks: { reach: 76, draw: (p, look) => {
    const s = look % 2 ? -1 : 1;
    const cracks = [[-64, 0, -40, 9 * s, -18, -5 * s, 8, 6 * s, 34, -6 * s, 64, 4 * s], [-18, -5 * s, -8, -26 * s, 8, -38 * s], [8, 6 * s, 20, 26 * s, 16, 44 * s], [34, -6 * s, 46, -24 * s]];
    for (const c of cracks) p.line(c, 11, see("#ff4a10", 0.22)).line(c, 6, "#2a1512").line(c, 3.4, "#ff6a1c").line(c, 1.2, "#ffd36a");
  } },
  // A split in the ice, 120 long, dark blue in the deep.
  crevasse: { reach: 80, draw: (p, look) => {
    const s = look % 2 ? -1 : 1;
    p.high(0).smooth([-74, 0, -40, -9 * s, -10, -4 * s, 24, -13 * s, 74, -2 * s, 40, 7 * s, 8, 12 * s, -30, 6 * s], "#e4f4fb", 0.1).smooth([-66, 0, -36, -6 * s, -8, -1 * s, 24, -9 * s, 66, -2 * s, 36, 4 * s, 8, 8 * s, -28, 4 * s], "#3f93bd", 0.3).smooth([-48, 0, -10, 1.5 * s, 22, -5 * s, 48, -1 * s, 20, 2 * s, -10, 4 * s], "#123c5c", 0.1);
  } },
  // A mammoth in the ice, whole after all this time.
  frozenMammoth: { reach: 96, draw: (p) => {
    // It lies under the ice of the glacier: only a dark shape, in ice that is a little clearer.
    p.of("ice").blob(0, 0, 80, 58, C.ICE, 5, 0.12, 0.1).of().glow(0, 0, 62, "#3f7d9b", 0.55);
    p.faint(0.6, () => {
      p.smooth([-46, -20, -18, -28, 14, -24, 34, -13, 38, 0, 34, 13, 14, 24, -18, 28, -46, 20, -54, 0], "#4a3527", 0.25).blob(36, 0, 17, 15, "#5a4130", 4, 0.1).horn(48, 0, 66, 9, 9, 4, "#4a3527", 4);
      for (const s of [-1, 1]) p.horn(44, s * 9, 62, s * 17, 5, 1.6, "#efe6cf", s * 8).oval(30, s * 15, 7, 5, "#3f2c20", s * 0.6);
    });
    for (const c of [[-60, -20, -30, -34, 4, -38], [10, 36, 34, 28, 54, 24], [-40, 12, -20, 4, -8, 14]]) p.line(c, 1.2, see("#2f6f8f", 0.6)).line(c.map((v) => v - 1.2), 1, see("#ffffff", 0.7));
  } },
  // The way into a wall of ice (of the map): from above only the floor in front of it shows, that gets dark where it goes under the edge.
  // It opens to the right; blocks that fell off the edge lie beside it.
  iceCave: { reach: 100, draw: (p) => {
    p.of("ice").high(0).smooth([-30, -20, -14, -31, 20, -30, 52, -37, 76, -26, 82, 4, 72, 30, 44, 36, 14, 29, -16, 30, -32, 18, -36, 0], C.ICE, 0.05).of();
    p.within([-60, -60, 40, -60, 40, 60, -60, 60], () => p.glow(-22, 0, 58, "#0b2c44", 1).glow(-22, 0, 44, "#04121e", 1));
    // The edge that hangs over it, broken in blocks: it goes over in the ice around it.
    p.of("iceBlocks").high(12).smooth([-84, -30, -62, -44, -34, -46, 2, -48, 14, -36, -2, -27, -14, -18, -22, -6, -23, 6, -17, 16, -4, 24, 14, 32, 4, 46, -32, 46, -64, 42, -86, 26, -92, 0], "#a9cbd9", 0.05);
    for (const [x, y, r] of [[22, -41, 9], [36, -45, 6], [24, 40, 8], [40, 41, 5], [54, -41, 4]]) p.high(4).blob(x, y, r, r * 0.8, "#a9cbd9", x, 0.18, 0.2);
    p.of().high(0);
  } },
  // Reeds from above: stems that lean out of every clump, some with a brown head.
  reeds: { reach: 32, draw: (p, look) => {
    const random = randomOf(look + 51);
    for (const [x, y] of [[-13, -4], [0, 5], [13, -3], [3, -9], [-8, 9], [15, 9]]) around(8, (a, i) => {
      const [b, long] = [a + random() * 0.7, 5 + random() * 6];
      const [u, v] = [x + Math.cos(b) * long, y + Math.sin(b) * long];
      p.high(2).line([x, y, (x + u) / 2 + 0.8, (y + v) / 2 - 0.8, u, v], 1.4, ["#8fa044", "#6d8a3a", "#a3a14d"][i % 3]).high(0);
      if (i % 4 === 0) p.high(2).ball(u, v, 1.7, "#6b4423").high(0);
    }, random() * 3);
  } },
  lilies: { reach: 40, draw: (p, look) => {
    for (const [x, y, r] of [[-16, -8, 10], [6, -14, 7.5], [16, 6, 11], [-5, 13, 8.5], [-25, 10, 6]]) {
      // Round, with a notch through which the water shows.
      const leaf = [x, y];
      for (let i = 0; i <= 16; i++) leaf.push(x + Math.cos(0.3 + (i / 16) * 5.68) * r, y + Math.sin(0.3 + (i / 16) * 5.68) * r);
      p.high(1).poly(leaf, "#4f8f45", 0.2).high(0);
      around(6, (a) => p.line([x, y, x + Math.cos(a) * r * 0.8, y + Math.sin(a) * r * 0.8], 0.5, see("#a9cf86", 0.6)), 0.52);
      if ((x + look) % 2 === 0) around(6, (a) => p.ball(x + Math.cos(a) * 3, y + Math.sin(a) * 3, 2.2, "#f7dfe9")), p.ball(x, y, 1.8, "#f7c93c");
    }
  } },
};

/** A skull from the side of the sky: `r` is its size, its nose to the right. */
const skull = (p: Pen, x: number, y: number, r: number, turn = 0) => p.part(x, y, turn, r / 10, () => {
  p.high(5).ball(0, 0, 9.6, C.BONE).high(2).smooth([6, -5, 15, -4, 17, 0, 15, 4, 6, 5], C.BONE).high(0);
  for (const s of [-1, 1]) p.oval(5, s * 4, 2.8, 2.2, C.DARK);
  p.poly([11, -1, 14, 0, 11, 1], C.DARK);
});
/** A spine with ribs on both sides. */
const cage = (p: Pen, from: number, to: number, count: number, wide: (t: number) => number, thick: number, back = 0.25) => {
  for (let i = 0; i < count; i++) {
    const t = i / (count - 1);
    const x = from + (to - from) * t;
    const w = wide(t);
    for (const s of [-1, 1]) p.high(thick * 1.1).horn(x, 0, x - w * back, s * w, thick, thick * 0.35, C.BONE, s * w * 0.32);
  }
  const n = Math.round(Math.abs(to - from) / (thick * 1.25));
  for (let i = 0; i <= n; i++) p.high(2).box(from + ((to - from) * i) / n, 0, thick * 0.95, thick * 1.7, tinted(C.BONE, i % 2 ? 1 : 0.93));
  p.high(0);
};

export const BONES: Record<string, Drawing> = {
  // A whale on its belly, 340 long: its head, with the long jaws, is on the right.
  whale: { reach: 200, draw: (p) => {
    p.glow(-20, 0, 175, "#8a7348", 0.35);
    cage(p, -168, -62, 9, () => 0.1, 7), cage(p, -66, 78, 11, (t) => 34 + Math.sin(t * Math.PI) * 30, 9.5);
    for (const s of [-1, 1]) {
      p.high(3).horn(-164, 0, -192, s * 26, 9, 2, C.BONE, s * 6);
      p.high(8).horn(86, s * 14, 190, s * 4, 17, 6, C.BONE, s * 25);
      p.high(4).horn(72, s * 30, 40, s * 78, 11, 5, C.BONE, s * 5);
      for (let i = 0; i < 4; i++) p.high(2).horn(42 - i * 3, s * 76, 26 + i * 9 - 14, s * (100 - Math.abs(i - 1.5) * 4), 4, 1.6, C.BONE);
    }
    p.high(9).smooth([72, -21, 96, -27, 126, -17, 164, -6, 176, 0, 164, 6, 126, 17, 96, 27, 72, 21, 64, 0], C.BONE, 0.3).high(0);
    for (const s of [-1, 1]) p.oval(100, s * 17, 7, 4.6, "#4f4432", s * 0.4).oval(128, s * 4, 9, 2, "#8d7f63");
    p.line([84, 0, 160, 0], 1.4, see("#6d6048", 0.7));
  } },
  // A dragon as it fell: horns and jaws on the right, its wings spread. 480 long.
  dragon: { reach: 285, draw: (p) => {
    p.glow(0, 0, 250, "#2b2019", 0.35);
    const tail = [-120, 0, -165, 14, -205, 6, -240, -20, -262, -50];
    for (let i = 0; i < 8; i += 2) p.high(3).horn(tail[i], tail[i + 1], tail[i + 2], tail[i + 3], 13 - i * 1.2, 10.6 - i * 1.2, C.BONE);
    for (let i = 0; i < 15; i++) p.high(2).box(-124 - i * 9, 4 + Math.sin(i / 3) * 8 - (i > 8 ? (i - 8) * 6 : 0), 4, 15 - i * 0.7, C.BONE, i > 8 ? 0.6 : 0);
    for (const s of [-1, 1]) {
      const [ex, ey, hx, hy] = [-8, s * 92, 62, s * 146];
      p.high(8).horn(42, s * 12, ex, ey, 14, 9, C.BONE, s * 12).horn(ex, ey, hx, hy, 10, 6, C.BONE, s * -10);
      for (const [x, y, b] of [[-88, 212, 22], [-24, 232, 14], [46, 226, 5]]) p.high(6).horn(hx, hy, x, s * y, 6.5, 1.6, C.BONE, s * b);
      p.faint(0.35, () => p.high(0).poly([ex, ey, hx, hy, 36, s * 206, 6, s * 188, -28, s * 212, -46, s * 178, -76, s * 196, -52, s * 130], "#7a5a45", 0.1));
      p.high(6).horn(-70, s * 14, -88, s * 62, 13, 8, C.BONE, s * 6).horn(-88, s * 62, -56, s * 82, 8, 5, C.BONE);
      for (const k of [-1, 0, 1]) p.high(2).horn(-56, s * 82, -36 + k * 3, s * (84 + k * 10), 4, 1, C.BONE);
    }
    cage(p, -118, 66, 12, (t) => 26 + Math.sin(t * Math.PI) * 30, 9), cage(p, 70, 128, 4, () => 13, 9, 0.6);
    for (const s of [-1, 1]) p.high(8).horn(140, s * 18, 100, s * 58, 12, 1.6, "#cbbd9d", s * 9).horn(146, s * 24, 122, s * 44, 7, 1.2, "#cbbd9d");
    p.high(10).smooth([126, -20, 150, -29, 182, -22, 218, -15, 252, -11, 260, 0, 252, 11, 218, 15, 182, 22, 150, 29, 126, 20, 118, 0], C.BONE, 0.32).high(0);
    for (const s of [-1, 1]) p.oval(168, s * 14, 11, 6, C.DARK, s * 0.3).oval(244, s * 5, 4, 2, C.DARK).line([184, s * 5, 214, s * 4, 238, s * 3], 1.4, see("#6d6048", 0.8));
    for (let x = 192; x < 254; x += 9) for (const s of [-1, 1]) p.horn(x, s * 14, x + 2, s * 21, 4, 0.6, "#f7f1df");
  } },
  // A mammoth with its long, bent tusks to the right.
  mammoth: { reach: 124, draw: (p) => {
    p.glow(-10, 0, 100, "#8fa3b3", 0.35);
    for (const [x, s] of [[-54, -1], [-54, 1], [22, -1], [22, 1]]) p.high(3).horn(x, s * 18, x + 10, s * 60, 10, 8, C.BONE, 4).ball(x + 11, s * 63, 6, C.BONE);
    cage(p, -72, 34, 9, (t) => 24 + Math.sin(t * Math.PI) * 25, 9, 0.1);
    p.high(2).horn(-72, 0, -94, 6, 6, 1.6, C.BONE);
    for (const s of [-1, 1]) p.high(9).horn(62, s * 13, 104, s * 34, 10, 7.4, "#f4ead2", s * 9).horn(104, s * 34, 109, s * 4, 7.4, 1.6, "#f4ead2", s * -8);
    p.high(9).smooth([32, -20, 50, -26, 68, -18, 76, 0, 68, 18, 50, 26, 32, 20, 26, 0], C.BONE, 0.3).high(0);
    for (const s of [-1, 1]) p.oval(58, s * 12, 5, 3.6, C.DARK);
    p.oval(69, 0, 3.6, 5, "#5d5140").of("snow").blob(-46, -4, 13, 7, C.SNOW, 3).blob(-4, 6, 11, 6, C.SNOW, 5).blob(42, -13, 8, 5, C.SNOW, 7);
  } },
  // Whoever came here before you. 0 plain, 1 with a pirate's hat and sword.
  body: { reach: 40, draw: (p, look) => {
    cage(p, -9, 7, 5, () => 6.5, 2.4, 0.1);
    for (const s of [-1, 1]) p.high(1).horn(-11, s * 2, -21, s * 7, 2.8, 2, C.BONE).horn(-21, s * 7, -30, s * 5, 2.4, 1.6, C.BONE).horn(7, s * 3, 3, s * 14, 2.6, 2, C.BONE).horn(3, s * 14, 13, s * 18, 2.2, 1.4, C.BONE);
    skull(p, 16, 0, 5.4);
    if (look === 1) p.high(3).smooth([10, -11, 17, -7, 21, 0, 17, 7, 10, 11, 12, 0], "#26232a", 0.4).high(2).horn(8, 20, 28, 26, 3.4, 1, C.STEEL, -3).box(8, 20, 2.4, 8, C.GOLD, 0.3).high(0);
  } },
  bones: { reach: 34, draw: (p, look) => {
    skull(p, look % 2 ? -8 : 8, -4, 7, look * 1.7);
    for (const [x, y, a] of [[-14, 8, 0.4], [4, 14, -0.5], [17, 9, 1.4], [-6, -15, 0.1], [-19, -5, 1.2]]) p.part(x, y, a + look, 1, () => p.high(1.5).rod([-7, 0, 7, 0], 2.6, C.BONE).ball(-8, -1.4, 1.9, C.BONE).ball(-8, 1.4, 1.9, C.BONE).ball(8, -1.4, 1.9, C.BONE).ball(8, 1.4, 1.9, C.BONE).high(0));
  } },
  // The skull of something big. 1 has horns and a sword in it.
  bigSkull: { reach: 60, draw: (p, look) => {
    if (look === 1) for (const s of [-1, 1]) p.high(8).horn(-10, s * 16, 10, s * 48, 12, 1.6, "#b9a985", s * -12);
    skull(p, 0, 0, 24);
    if (look === 1) p.high(9).horn(-6, 4, -34, -28, 5, 6, C.STEEL).box(-31, -25, 4, 18, C.GOLD, Math.atan2(-32, -28)).rod([-33, -27, -40, -35], 4, C.DARK_WOOD).high(0);
  } },
  tusk: { reach: 44, draw: (p) => void p.high(5).horn(-34, 8, 34, 8, 12, 1.6, "#f1e7cc", -24).high(0) },
};
