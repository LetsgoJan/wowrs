import { ELEMENTS, ELEMENT_COLORS, LEAGUES, type CombatStyle, type Element, type ItemType } from "@prymoris/shared";
import { drawSymbolStone } from "./altars";
import { SKIN_COLOR } from "./figure";
import { drawItem } from "./itemIcons";
import { canvasShapes, npcDrawing, type Shapes } from "./npcSprites";
import { drawStyleIcon } from "./styleIcons";

/**
 * The pictures on the progression board (see Progression in docs/DESIGN.md): the drawings of the game itself, and
 * simple ones of its own for places and deeds. Every picture is drawn around (0, 0), in a box from -20 to 20.
 */

const OUTLINE = "#1a1410";
const NPC_LINES = "#2a2420";

const G = "#e8c467";
const GD = "#a9741f";
const ST = "#c9c4bb";
const SD = "#7d776e";
const WD = "#8d5a2b";
const W = "#58a8dc";
const GR = "#43834a";
const PA = "#ecd9a8";
const RED = "#c0392b";
/** The colors of the elements as dots in a ring, from the top. */
const RING = ELEMENTS.map((e) => ELEMENT_COLORS[e]);

/** A star with `n` points: `r` to the points, `q` to the corners between them. */
const star = (n: number, r: number, q: number, x = 0, y = 0, t = -Math.PI / 2) => Array.from({ length: n * 2 }, (_, i) => { const a = t + (i * Math.PI) / n, k = i % 2 ? q : r; return [x + Math.cos(a) * k, y + Math.sin(a) * k]; }).flat();
const tree = (s: Shapes, x: number, y: number, k = 1, c = GR) => {
  s.poly([x - 0.07 * k, y, x + 0.07 * k, y, x + 0.07 * k, y + 0.35 * k, x - 0.07 * k, y + 0.35 * k], WD);
  s.poly([x, y - 0.75 * k, x + 0.42 * k, y + 0.08 * k, x - 0.42 * k, y + 0.08 * k], c);
};
const house = (s: Shapes, x: number, y: number, k = 1, roof = "#a5473a") => {
  s.poly([x - 0.36 * k, y, x + 0.36 * k, y, x + 0.36 * k, y + 0.5 * k, x - 0.36 * k, y + 0.5 * k], PA);
  s.poly([x - 0.5 * k, y, x, y - 0.48 * k, x + 0.5 * k, y], roof);
  s.poly([x - 0.1 * k, y + 0.2 * k, x + 0.1 * k, y + 0.2 * k, x + 0.1 * k, y + 0.5 * k, x - 0.1 * k, y + 0.5 * k], "#4a2c15");
};
const mountain = (s: Shapes, x: number, y: number, k: number, c = "#8a847b", snow = true) => {
  s.poly([x - 0.7 * k, y, x, y - 1.2 * k, x + 0.7 * k, y], c);
  if (snow) s.poly([x - 0.24 * k, y - 0.78 * k, x, y - 1.2 * k, x + 0.24 * k, y - 0.78 * k, x + 0.08 * k, y - 0.66 * k, x - 0.06 * k, y - 0.8 * k], "#f4f7f9");
};
/** A sword across the whole icon, leaning to a side (-1 or 1). */
const sword = (s: Shapes, side: number) => {
  const cos = Math.cos((side * Math.PI) / 4);
  const sin = Math.sin((side * Math.PI) / 4);
  const p = (points: number[]) => points.map((n, i) => (i % 2 === 0 ? n * cos - points[i + 1] * sin : points[i - 1] * sin + n * cos));
  s.poly(p([-0.1, 0.45, -0.1, -0.85, 0, -1.08, 0.1, -0.85, 0.1, 0.45]), "#d9e0e3");
  s.poly(p([-0.34, 0.45, 0.34, 0.45, 0.34, 0.6, -0.34, 0.6]), G);
  s.poly(p([-0.08, 0.6, 0.08, 0.6, 0.08, 0.95, -0.08, 0.95]), "#4e342e");
};
const cup = (s: Shapes, c = G) => {
  s.circle(-0.52, -0.38, 0.26, "#5d4313");
  s.circle(0.52, -0.38, 0.26, "#5d4313");
  s.poly([-0.55, -0.8, 0.55, -0.8, 0.42, -0.05, 0.14, 0.2, -0.14, 0.2, -0.42, -0.05], c);
  s.poly([-0.09, 0.2, 0.09, 0.2, 0.12, 0.55, -0.12, 0.55], GD);
  s.poly([-0.42, 0.55, 0.42, 0.55, 0.42, 0.8, -0.42, 0.8], c);
};
const shield = (s: Shapes, c: string) => s.poly([-0.72, -0.72, 0, -0.92, 0.72, -0.72, 0.66, 0.15, 0, 0.95, -0.66, 0.15], c);
const skull = (s: Shapes, x = 0, y = 0, k = 1) => {
  s.poly([x - 0.36 * k, y + 0.2 * k, x + 0.36 * k, y + 0.2 * k, x + 0.3 * k, y + 0.75 * k, x - 0.3 * k, y + 0.75 * k], "#e7dfcc");
  s.circle(x, y - 0.12 * k, 0.62 * k, "#f1ead9");
  s.circle(x - 0.25 * k, y - 0.05 * k, 0.17 * k, "#221a14");
  s.circle(x + 0.25 * k, y - 0.05 * k, 0.17 * k, "#221a14");
  s.line([x - 0.1 * k, y + 0.5 * k, x - 0.1 * k, y + 0.72 * k], 0.06 * k, "#221a14");
  s.line([x + 0.1 * k, y + 0.5 * k, x + 0.1 * k, y + 0.72 * k], 0.06 * k, "#221a14");
};
const coin = (s: Shapes, x: number, y: number, r: number) => {
  s.circle(x, y, r, G);
  s.circle(x, y, r * 0.66, "#f5d98a");
};
/** A rectangle from its corner. */
const block = (s: Shapes, x: number, y: number, w: number, h: number, c: string) => s.poly([x, y, x + w, y, x + w, y + h, x, y + h], c);

/** A little man from above, `k` large, facing `angle` (radians, 0 is right); with a sword in its right hand if `armed`. */
const man = (s: Shapes, x: number, y: number, c: string, k = 1, angle = -Math.PI / 2, armed = false) => {
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);
  const at = (forward: number, side: number): [number, number] => [x + (forward * cos - side * sin) * k, y + (forward * sin + side * cos) * k];
  if (armed) {
    s.line([...at(0.26, 0.38), ...at(0.95, 0.38)], 0.13 * k, "#d9e0e3");
    s.line([...at(0.42, 0.22), ...at(0.42, 0.54)], 0.1 * k, G);
  }
  for (const side of [-0.38, 0.38]) s.circle(...at(0.26, side), 0.13 * k, SKIN_COLOR);
  s.ellipse(x, y, 0.28 * k, 0.5 * k, c, angle);
  s.circle(x, y, 0.26 * k, SKIN_COLOR);
};

/** The drawings of its own, in units of the picture: (1, 0) is its right edge. */
const PICTURES = {
  compass: (s) => {
    s.circle(0, 0, 1, GD);
    s.circle(0, 0, 0.82, "#f3ead0");
    s.poly(star(4, 0.76, 0.16, 0, 0, 0), "#c8b98f");
    s.poly([0, -0.7, 0.17, 0, -0.17, 0], RED);
    s.poly([0, 0.7, 0.17, 0, -0.17, 0], "#37474f");
    s.circle(0, 0, 0.11, G);
  },
  disciple: (s) => {
    s.poly([-0.95, 0.0, 0, 0.25, 0.95, 0.0, 0.95, 0.7, 0, 0.95, -0.95, 0.7], "#3f6f94");
    s.poly([-0.85, -0.08, -0.08, 0.14, -0.08, 0.82, -0.85, 0.58], "#f3ead0");
    s.poly([0.85, -0.08, 0.08, 0.14, 0.08, 0.82, 0.85, 0.58], "#e6d8b8");
    s.poly(star(8, 0.55, 0.26, 0, -0.45), "#8fc4ef");
    s.circle(0, -0.45, 0.18, "#ffffff");
  },
  gladiator: (s) => {
    sword(s, 1);
    sword(s, -1);
  },
  map: (s) => {
    s.poly([-0.9, -0.55, -0.3, -0.75, 0.3, -0.55, 0.9, -0.75, 0.9, 0.55, 0.3, 0.75, -0.3, 0.55, -0.9, 0.75], PA);
    s.line([-0.3, -0.7, -0.3, 0.5], 0.04, "#a88c56");
    s.line([0.3, -0.5, 0.3, 0.7], 0.04, "#a88c56");
    s.line([-0.65, 0.35, -0.2, 0.05, 0.15, 0.25, 0.5, -0.2], 0.08, RED);
    s.circle(0.5, -0.25, 0.14, RED);
  },
  portal: (s) => {
    s.circle(0, 0, 0.95, ST);
    for (let i = 0; i < 7; i++) {
      const a = -Math.PI / 2 + (i / 7) * Math.PI * 2;
      s.circle(Math.cos(a) * 0.8, Math.sin(a) * 0.8, 0.17, RING[i]);
    }
    s.circle(0, 0, 0.55, "#4a2f7a");
    s.circle(0, 0, 0.32, "#8f6bd6");
    s.circle(0, 0, 0.13, "#ffffff");
  },
  scroll: (s) => {
    s.poly([-0.55, -0.7, 0.55, -0.7, 0.55, 0.7, -0.55, 0.7], PA);
    for (const y of [-0.3, 0, 0.3]) s.line([-0.32, y, y ? 0.32 : 0.15, y], 0.08, "#7a6236");
    for (const y of [-0.75, 0.75]) s.poly([-0.78, y - 0.14, 0.78, y - 0.14, 0.78, y + 0.14, -0.78, y + 0.14], "#d8c084");
  },
  skull: (s) => skull(s),
  target: (s) => {
    [["#e8dcc0", 0.95], [RED, 0.75], ["#e8dcc0", 0.52], [RED, 0.3]].forEach(([c, r]) => s.circle(0, 0, r as number, c as string));
    s.line([0, 0, 0.85, -0.85], 0.1, WD);
    s.poly([0.62, -0.88, 0.95, -0.95, 0.88, -0.62, 0.7, -0.7], "#f4f7f9");
  },
  town: (s) => {
    house(s, -0.42, 0.1, 0.95, "#5d7891");
    house(s, 0.35, 0.18, 1.2);
  },
  bars: (s) => {
    block(s, -0.85, 0.2, 0.48, 0.65, "#66bb6a");
    block(s, -0.24, -0.25, 0.48, 1.1, "#42a5f5");
    block(s, 0.37, -0.78, 0.48, 1.63, G);
  },
  base: (s) => {
    block(s, -0.95, 0.4, 1.9, 0.45, SD);
    block(s, -0.72, -0.05, 1.44, 0.45, "#9a948b");
    block(s, -0.48, -0.5, 0.96, 0.45, ST);
    s.line([-0.25, 0.4, -0.25, 0.85], 0.05, "#3b362f");
    s.line([0.25, 0.4, 0.25, 0.85], 0.05, "#3b362f");
    s.line([0, -0.05, 0, 0.4], 0.05, "#3b362f");
  },
  peak: (s) => {
    mountain(s, 0.42, 0.8, 0.75, "#6f6a62");
    mountain(s, -0.2, 0.8, 1.05);
    s.line([-0.2, -0.45, -0.2, -0.95], 0.07, "#4e342e");
    s.poly([-0.2, -0.98, 0.3, -0.8, -0.2, -0.62], RED);
  },
  elements: (s) => {
    for (let i = 0; i < 7; i++) {
      const a = -Math.PI / 2 + (i / 7) * Math.PI * 2;
      s.circle(Math.cos(a) * 0.68, Math.sin(a) * 0.68, 0.27, RING[i]);
    }
    s.circle(0, 0, 0.26, "#fff4d8");
  },
  slayer: (s) => {
    sword(s, 1);
    skull(s, 0, 0.05, 0.85);
  },
  hammer: (s) => {
    s.poly([-0.1, -0.4, 0.1, -0.4, 0.1, 0.95, -0.1, 0.95], WD);
    s.poly([-0.7, -0.85, 0.55, -0.85, 0.8, -0.6, 0.55, -0.3, -0.7, -0.3], "#9ea7ad");
  },
  cup: (s) => cup(s),
  cupKills: (s) => {
    cup(s);
    skull(s, 0, -0.42, 0.36);
  },
  cupBosses: (s) => {
    cup(s, "#c98a4b");
    s.poly([-0.34, -0.25, -0.34, -0.65, -0.15, -0.45, 0, -0.7, 0.15, -0.45, 0.34, -0.65, 0.34, -0.25], "#fff0b8");
  },
  cupJobs: (s) => {
    cup(s, ST);
    s.line([-0.18, 0, 0.12, -0.45], 0.1, WD);
    s.circle(0.14, -0.48, 0.15, "#6f7b82");
  },
  cupOverall: (s) => {
    cup(s, "#8fbf8f");
    coin(s, 0, -0.42, 0.22);
  },
  cupAll: (s) => {
    cup(s);
    s.poly(star(5, 0.32, 0.14, 0, -0.42), "#fff");
  },
  eye: (s) => {
    s.poly([-0.98, 0, -0.5, -0.5, 0, -0.65, 0.5, -0.5, 0.98, 0, 0.5, 0.5, 0, 0.65, -0.5, 0.5], "#5f8f3f");
    s.circle(0, 0, 0.46, "#f6d55c");
    s.ellipse(0, 0, 0.12, 0.4, "#1c1410");
  },
  helmet: (s) => {
    s.poly([-0.7, 0.1, -0.6, -0.5, 0, -0.85, 0.6, -0.5, 0.7, 0.1, 0.7, 0.75, 0.25, 0.75, 0.25, 0.15, -0.25, 0.15, -0.25, 0.75, -0.7, 0.75], "#9fb0bb");
    block(s, -0.7, -0.1, 1.4, 0.22, G);
  },
  coins: (s) => {
    coin(s, -0.4, 0.4, 0.42);
    coin(s, 0.42, 0.38, 0.42);
    coin(s, 0, -0.25, 0.48);
  },
  chest: (s) => {
    block(s, -0.85, -0.1, 1.7, 0.85, WD);
    s.poly([-0.85, -0.1, -0.7, -0.65, 0.7, -0.65, 0.85, -0.1], "#a9743f");
    block(s, -0.85, -0.18, 1.7, 0.16, G);
    block(s, -0.16, -0.2, 0.32, 0.38, G);
    s.circle(0, 0, 0.07, "#221a14");
  },
  brawl: (s) => {
    man(s, 0, 0.6, "#1e63d6");
    man(s, -0.52, -0.35, "#e53935");
    man(s, 0.52, -0.35, "#43a047");
  },
  duel: (s) => {
    man(s, -0.52, 0.45, "#e53935");
    man(s, 0.52, -0.45, "#1e63d6");
    s.line([-0.75, -0.75, 0.75, 0.75], 0.09, G);
  },
  ranked: (s) => {
    shield(s, "#4f7cac");
    s.poly([-0.42, 0.05, 0, -0.32, 0.42, 0.05, 0.42, 0.3, 0, -0.06, -0.42, 0.3], G);
    s.poly([-0.42, -0.32, 0, -0.68, 0.42, -0.32, 0.42, -0.08, 0, -0.44, -0.42, -0.08], G);
  },
  feat: (s) => {
    s.poly([-0.4, 0.1, -0.1, 0.1, -0.25, 0.98, -0.45, 0.75, -0.7, 0.85], RED);
    s.poly([0.4, 0.1, 0.1, 0.1, 0.25, 0.98, 0.45, 0.75, 0.7, 0.85], RED);
    s.poly(star(10, 0.72, 0.56, 0, -0.2), G);
    s.poly(star(5, 0.38, 0.17, 0, -0.2), "#fff");
  },
  arena: (s) => {
    s.poly([-0.55, -0.85, 0.55, -0.85, 1, 0, 0.55, 0.85, -0.55, 0.85, -1, 0], WD);
    s.poly([-0.44, -0.66, 0.44, -0.66, 0.78, 0, 0.44, 0.66, -0.44, 0.66, -0.78, 0], "#dcc28c");
  },
  coast: (s) => {
    s.circle(0, 0, 0.95, W);
    s.poly([-0.93, -0.2, -0.6, -0.72, 0, -0.95, 0.6, -0.72, 0.93, -0.2, 0.3, 0.05, 0, -0.15, -0.4, 0.1], "#ecd9a8");
    s.line([-0.55, 0.45, -0.25, 0.32, 0.05, 0.45, 0.35, 0.32, 0.6, 0.45], 0.08, "#e8f5fd");
  },
  rocks: (s) => {
    s.circle(0, 0, 0.95, W);
    s.poly([-0.8, 0.45, -0.6, -0.3, -0.25, -0.05, 0.05, -0.7, 0.4, -0.1, 0.65, -0.35, 0.85, 0.4], ST);
    s.line([-0.55, 0.6, -0.25, 0.47, 0.05, 0.6, 0.35, 0.47, 0.6, 0.6], 0.08, "#e8f5fd");
  },
  plain: (s) => {
    s.circle(0, 0, 0.95, "#a9dcf0");
    s.poly([-0.93, 0.15, -0.4, 0, 0.2, 0.18, 0.93, 0.05, 0.6, 0.72, 0, 0.95, -0.6, 0.72], "#7fbf4d");
    s.line([0.3, 0.2, 0.3, -0.25], 0.12, WD);
    s.circle(0.3, -0.4, 0.32, "#4f8f3a");
  },
  fireLands: (s) => {
    mountain(s, 0.4, 0.7, 0.85, "#3a2226", false);
    mountain(s, -0.25, 0.7, 1.15, "#4d2a2c", false);
    s.line([-0.25, -0.4, -0.15, 0, -0.35, 0.35, -0.2, 0.68], 0.12, "#f17611");
  },
  volcano: (s) => {
    s.poly([-0.95, 0.75, -0.3, -0.35, 0.3, -0.35, 0.95, 0.75], "#5a2e25");
    s.poly([-0.3, -0.35, 0.3, -0.35, 0.2, 0.15, 0.05, -0.1, -0.12, 0.45], "#f17611");
    s.circle(-0.1, -0.6, 0.16, "#ffb347");
    s.circle(0.2, -0.78, 0.1, "#ffb347");
  },
  village: (s) => {
    block(s, -0.95, 0.45, 1.9, 0.4, W);
    house(s, -0.38, -0.05, 1);
    house(s, 0.42, -0.02, 0.9, "#4f7d5a");
  },
  cape: (s) => {
    block(s, -0.95, 0.5, 1.9, 0.35, W);
    s.poly([-0.95, 0.5, -0.7, 0.05, -0.1, -0.05, 0.35, 0.15, 0.6, 0.5], SD);
    block(s, -0.4, -0.65, 0.12, 0.7, WD);
    s.circle(-0.34, -0.72, 0.2, "#ffd54f");
  },
  forest: (s) => {
    tree(s, 0, -0.1, 1.0, "#2f6a36");
    tree(s, -0.5, 0.3, 0.95);
    tree(s, 0.5, 0.35, 0.95, "#4f9a55");
  },
  lake: (s) => {
    s.ellipse(0, 0.3, 0.95, 0.5, W);
    s.ellipse(0.2, 0.28, 0.3, 0.15, "#7fae5f");
    tree(s, 0.2, 0.0, 0.55);
    tree(s, -0.6, -0.15, 0.85, "#2f6a36");
  },
  camp: (s) => {
    house(s, 0, -0.1, 1.3, WD);
    s.poly([-0.85, 0.6, 0.85, 0.6, 0.85, 0.82, -0.85, 0.82], "#8d5a2b");
    s.circle(0.85, 0.71, 0.14, "#d7a86e");
  },
  ruin: (s) => {
    block(s, -0.85, 0.55, 1.7, 0.25, SD);
    block(s, -0.65, -0.55, 0.32, 1.1, ST);
    block(s, 0.0, -0.05, 0.32, 0.6, ST);
    block(s, 0.48, 0.3, 0.25, 0.25, ST);
    block(s, -0.78, -0.75, 0.58, 0.2, ST);
  },
  swamp: (s) => {
    s.ellipse(0, 0.35, 0.95, 0.45, "#4b6b3a");
    s.ellipse(0.1, 0.4, 0.55, 0.22, "#2f4a4a");
    for (const x of [-0.55, -0.35, 0.6]) {
      s.line([x, 0.3, x, -0.55], 0.06, "#7fae5f");
      s.ellipse(x, -0.5, 0.09, 0.22, WD);
    }
  },
  ancient: (s) => {
    for (let i = 0; i < 8; i++) {
      const a = i / 8 * Math.PI * 2;
      s.circle(Math.cos(a) * 0.62, Math.sin(a) * 0.62, 0.33, i % 2 ? "#2a5a2f" : "#316a35");
    }
    for (let i = 0; i < 5; i++) {
      const a = i / 5 * Math.PI * 2;
      s.circle(Math.cos(a) * 0.3, Math.sin(a) * 0.3, 0.27, i % 2 ? "#438443" : "#4b8f48");
    }
    s.circle(0, 0, 0.22, "#68ab5a");
  },
  mountains: (s) => {
    mountain(s, 0.4, 0.7, 0.85, "#6f6a62", false);
    mountain(s, -0.25, 0.7, 1.15, "#8a847b", false);
  },
  mountainLake: (s) => {
    mountain(s, 0.3, 0.3, 0.9, "#7d776e");
    mountain(s, -0.4, 0.3, 0.75, "#8a847b");
    s.ellipse(0, 0.5, 0.9, 0.35, W);
  },
  mine: (s) => {
    s.poly([-0.95, 0.75, -0.6, -0.45, 0, -0.85, 0.65, -0.4, 0.95, 0.75], SD);
    s.poly([-0.4, 0.75, -0.4, -0.1, 0.4, -0.1, 0.4, 0.75], "#17110d");
    block(s, -0.52, -0.2, 1.04, 0.16, WD);
    block(s, -0.52, -0.04, 0.15, 0.79, WD);
    block(s, 0.37, -0.04, 0.15, 0.79, WD);
  },
  frost: (s) => {
    mountain(s, 0.4, 0.7, 0.85, "#9fc4d8");
    mountain(s, -0.25, 0.7, 1.15, "#b9e6f7");
  },
  glacier: (s) => {
    s.poly([-0.9, 0.6, -0.7, -0.2, -0.3, 0.1, -0.1, -0.8, 0.25, 0, 0.55, -0.4, 0.9, 0.6], "#b9e6f7");
    s.poly([-0.1, -0.8, 0.05, 0.6, 0.25, 0], "#8fd0ea");
    s.poly([-0.7, -0.2, -0.55, 0.6, -0.3, 0.1], "#8fd0ea");
  },
  fortress: (s) => {
    block(s, -0.7, -0.15, 1.4, 0.9, ST);
    for (const x of [-0.92, 0.48]) {
      block(s, x, -0.55, 0.44, 1.3, "#a7a29a");
      for (const d of [0, 0.3]) block(s, x + d, -0.75, 0.14, 0.2, "#a7a29a");
    }
    s.poly([-0.2, 0.75, -0.2, 0.25, 0, 0.08, 0.2, 0.25, 0.2, 0.75], "#2a2018");
  },
  lock: (s) => {
    s.circle(0, -0.25, 0.48, "#1a1410");
    s.circle(0, -0.25, 0.3, "#5d5243");
    block(s, -0.62, -0.1, 1.24, 0.9, "#8a7c62");
    s.circle(0, 0.28, 0.14, "#1a1410");
  },
  bank: (s) => {
    block(s, -0.85, 0.6, 1.7, 0.2, ST);
    s.poly([-0.95, -0.35, 0, -0.9, 0.95, -0.35], ST);
    for (const x of [-0.7, -0.25, 0.2, 0.55]) block(s, x, -0.33, 0.2, 0.93, "#e6d8b8");
    s.circle(0, -0.55, 0.13, G);
  },
  flag: (s) => {
    s.line([-0.5, 0.9, -0.5, -0.85], 0.12, WD);
    s.poly([-0.5, -0.88, 0.7, -0.5, -0.5, -0.1], G);
  },
  dagger: (s) => sword(s, 1),
  streak: (s) => s.poly([0, -0.95, 0.5, -0.3, 0.62, 0.3, 0.3, 0.85, -0.3, 0.85, -0.62, 0.3, -0.35, -0.15, -0.15, 0.05], "#e64a19"),
  /** A small one against a big one. */
  underdog: (s) => {
    man(s, -0.68, 0.14, G, 0.75, 0, true);
    man(s, 0.6, 0, SD, 1.2, Math.PI, true);
  },
  /** The developer: a man with a crown, who looks down. */
  dev: (s) => {
    for (const side of [-0.62, 0.62]) s.circle(side, 0.52, 0.2, SKIN_COLOR);
    s.ellipse(0, 0.1, 0.92, 0.5, "#7b3fa0");
    s.circle(0, 0.16, 0.48, SKIN_COLOR);
    s.poly([-0.5, 0.06, -0.62, -0.72, -0.25, -0.36, 0, -0.86, 0.25, -0.36, 0.62, -0.72, 0.5, 0.06], G);
    s.circle(0, -0.14, 0.1, RED);
  },
  outpost: (s) => {
    s.ellipse(0, 0.55, 0.95, 0.38, PA);
    house(s, -0.3, -0.05, 1, WD);
    s.line([0.5, 0.55, 0.5, -0.9], 0.09, "#4e342e");
    s.poly([0.5, -0.9, 0.98, -0.68, 0.5, -0.42], "#221a14");
  },
  nest: (s) => {
    s.circle(0, 0, 0.95, SD);
    s.circle(0, 0, 0.7, "#5a1a10");
    for (const [x, y, r] of [[-0.32, -0.28, 0.16], [0.36, 0.3, 0.2], [-0.3, 0.38, 0.11]]) s.circle(x, y, r, "#ff8a3d");
    s.ellipse(0.12, -0.12, 0.2, 0.27, "#f3ead0");
  },
} satisfies Record<string, (s: Shapes) => void>;

/** Creatures that stick out of their ball are drawn a little smaller. */
const NPC_SIZES: Partial<Record<string, number>> = { Dragon: 15, Harpy: 16, "Snow Leopard": 16, "Storm Spirit": 16 };

function shapes(ctx: CanvasRenderingContext2D, draw: (s: Shapes) => void, size = 17, outline = OUTLINE): void {
  ctx.scale(size, size);
  draw(canvasShapes(ctx, 1.3 / size, outline));
}

/** Draws a picture of the board ("pic:map", "npc:Dragon", "me"), or returns false when there is none like it. `own`: the element of the player. */
export function drawProgressionIcon(ctx: CanvasRenderingContext2D, icon: string, own: Element = "earth"): boolean {
  const split = icon.indexOf(":");
  const kind = split < 0 ? icon : icon.slice(0, split);
  const name = icon.slice(split + 1);
  ctx.save();
  const known = (() => {
    switch (kind) {
      case "me":
        shapes(ctx, (s) => man(s, 0, -0.05, ELEMENT_COLORS[own], 1.9, Math.PI / 2));
        return true;
      case "pic":
        if (!Object.hasOwn(PICTURES, name)) return false;
        shapes(ctx, PICTURES[name as keyof typeof PICTURES]);
        return true;
      case "npc": {
        const drawing = npcDrawing(name);
        if (!drawing) return false;
        ctx.rotate(-Math.PI / 2);
        shapes(ctx, drawing, NPC_SIZES[name], NPC_LINES);
        return true;
      }
      case "league": {
        const league = LEAGUES.find((l) => l.name === name);
        if (!league) return false;
        shapes(ctx, (s) => {
          shield(s, league.color);
          s.poly(star(5, 0.45, 0.2), "#fff8e0");
        });
        return true;
      }
      case "item":
        drawItem(ctx, name as ItemType, 0, 0, 36);
        return true;
      case "style":
        drawStyleIcon(ctx, name as CombatStyle, 0, 0, 36);
        return true;
      case "element":
        drawSymbolStone(ctx, name as Element, 0, 0, 18);
        return true;
      default:
        return false;
    }
  })();
  ctx.restore();
  return known;
}
