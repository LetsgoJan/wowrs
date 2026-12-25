import type { GameMap } from "@prymoris/shared";
import { decorationsNear, type Decoration, type DecorationType } from "./decorations";

/**
 * Draws the decoration of the maps (see decorations.ts) from above with simple shapes, in world units around its
 * middle, lit from the upper left. It has no outlines, so it does not look like a character or something to use.
 */

type Point = readonly [x: number, y: number];

/** The shapes a decoration is made of. */
export interface Brush {
  circle(x: number, y: number, r: number, color: string): void;
  ellipse(x: number, y: number, rx: number, ry: number, turn: number, color: string): void;
  /** A line with round ends. */
  line(points: readonly Point[], width: number, color: string): void;
  poly(points: readonly Point[], color: string): void;
  /** A round leaf with a notch that starts at angle `turn`. */
  leaf(x: number, y: number, r: number, turn: number, color: string): void;
}

const SHADOW = "rgba(0, 0, 0, 0.25)";
const TREE_SHADOW = "rgba(0, 0, 0, 0.35)";

function stone(b: Brush, x: number, y: number, r: number, color: string, light: string): void {
  b.ellipse(x + 1.5, y + 1.5, r, r * 0.8, 0.3, SHADOW);
  b.ellipse(x, y, r, r * 0.8, 0.3, color);
  b.ellipse(x - r * 0.25, y - r * 0.22, r * 0.55, r * 0.4, 0.3, light);
}

function star(x: number, y: number, points: number, outer: number, inner: number, turn = 0): Point[] {
  return Array.from({ length: points * 2 }, (_, i) => {
    const a = turn + (i * Math.PI) / points;
    const r = i % 2 ? inner : outer;
    return [x + Math.cos(a) * r, y + Math.sin(a) * r] as const;
  });
}

function blades(b: Brush, color: string): void {
  for (const [x, y] of [[-5, -5], [-2, -8], [1, -9], [4, -6]]) b.line([[x * 0.3, 2], [x * 0.6, y * 0.5], [x, y]], 1.3, color);
}

/** The layers of a pine, the lowest first: how big, and how far turned. */
const PINE_LAYERS = [{ r: 15, turn: 0 }, { r: 11, turn: 0.35 }, { r: 7, turn: 0 }];

/** A pine: layers of pointed branches; `snow`: the colors of the snow on them. */
function pine(b: Brush, greens: readonly string[], top: string, snow?: readonly string[]): void {
  b.circle(5, 5, 14, TREE_SHADOW);
  PINE_LAYERS.forEach(({ r, turn }, i) => {
    b.poly(star(0, 0, 9, r, r * 0.68, turn), greens[i]);
    if (snow) b.poly(star(-1.5, -1.5, 9, r * 0.72, r * 0.5, turn), snow[i]);
  });
  b.circle(-1, -1, 1.6, top);
}

function deadBranches(b: Brush, shift: number, color: string): void {
  for (let i = 0; i < 6; i++) {
    const a = (i * Math.PI) / 3 + 0.4;
    const at = (angle: number, r: number): Point => [Math.cos(angle) * r + shift, Math.sin(angle) * r + shift];
    b.line([[shift, shift], at(a, 7), at(a + 0.25, 13)], 1.8, color);
    b.line([at(a, 7), at(a - 0.4, 11)], 1.1, color);
  }
  b.circle(shift, shift, 3.2, color);
}

const FLOWERS = [
  { petals: "#f4f1e4", heart: "#e0a93a" },
  { petals: "#f2cf4a", heart: "#8a5a1c" },
  { petals: "#8fa8e8", heart: "#8a5a1c" },
];

/** How every decoration is drawn; `look` is 0 to 1. */
export const DECORATION_DRAWINGS: Record<DecorationType, (b: Brush, look: number) => void> = {
  flowers: (b, look) => {
    const { petals, heart } = FLOWERS[Math.floor(look * FLOWERS.length)];
    for (const [x, y] of [[-5, 1], [0, -4], [5, 0], [1, 4]]) {
      for (let i = 0; i < 5; i++) {
        const a = (i * Math.PI * 2) / 5;
        b.circle(x + Math.cos(a) * 1.5, y + Math.sin(a) * 1.5, 1.1, petals);
      }
      b.circle(x, y, 0.9, heart);
    }
  },
  shrub: (b) => {
    b.ellipse(1.5, 2, 8, 6.5, 0, SHADOW);
    for (const [x, y] of [[-3, 1], [3, 2], [1, -3]]) b.circle(x, y, 4.4, "#3f7a31");
    for (const [x, y] of [[-4, -1], [0, -4], [2, 1]]) b.circle(x, y, 2, "#64a04a");
  },
  stones: (b) => {
    stone(b, -2, 0, 5, "#8a8580", "#a8a39d");
    stone(b, 5, 3, 2.8, "#7c7772", "#9a958f");
  },
  fern: (b) => {
    for (let i = 0; i < 6; i++) {
      const a = (i * Math.PI) / 3 + 0.3;
      const x = Math.cos(a);
      const y = Math.sin(a);
      b.line([[0, 0], [x * 8, y * 8]], 1.1, "#5a8c4a");
      // The leaves on both sides of the stem.
      for (const d of [3, 5]) {
        b.line([[x * d - y * 2.2, y * d + x * 2.2], [x * (d + 1), y * (d + 1)], [x * d + y * 2.2, y * d - x * 2.2]], 1, "#4a7a3d");
      }
    }
  },
  mushrooms: (b, look) => {
    for (const [x, y, r] of [[-3, 0, 3.6], [3, -2, 2.6], [2, 4, 2.1]]) {
      b.circle(x + 1, y + 1, r, SHADOW);
      b.circle(x, y, r, look < 0.5 ? "#b5533c" : "#b08a5c");
      b.circle(x - r * 0.3, y - r * 0.35, r * 0.26, "#eadfca");
      b.circle(x + r * 0.35, y + r * 0.1, r * 0.2, "#eadfca");
    }
  },
  mossyStone: (b) => {
    stone(b, 0, 0, 6, "#6f6c66", "#89857e");
    b.ellipse(-1, -1.5, 3.6, 2.4, 0.5, "#4f7a3c");
    b.circle(3, 1.5, 1.4, "#4f7a3c");
  },
  pebbles: (b) => {
    for (const [x, y, r] of [[-5, 1, 2.2], [0, -3, 1.7], [4, 2, 2.5], [-1, 4, 1.4]]) stone(b, x, y, r, "#91805f", "#ad9b78");
  },
  dryGrass: (b) => blades(b, "#a99550"),
  beachGrass: (b) => blades(b, "#8f9a4c"),
  starfish: (b) => {
    b.poly(star(1, 1, 5, 5.5, 2.2, 0.3), SHADOW);
    b.poly(star(0, 0, 5, 5.5, 2.2, 0.3), "#d9784a");
    for (let i = 0; i < 5; i++) {
      const a = 0.3 + (i * Math.PI * 2) / 5;
      b.circle(Math.cos(a) * 2.6, Math.sin(a) * 2.6, 0.6, "#f1b48c");
    }
  },
  driftwood: (b) => {
    b.line([[-7, 3], [8, -1]], 3, SHADOW);
    b.line([[-8, 2], [7, -2]], 3, "#96795a");
    b.line([[0, 0], [3, -5]], 1.8, "#96795a");
    b.line([[-6, 1], [4, -1.6]], 0.8, "#b99d7b");
  },
  seaweed: (b) => {
    for (const x of [-4, 0, 4]) b.line([[x, 5], [x + 1.5, 2], [x - 1, -1], [x + 1, -5]], 1.4, "rgba(42, 118, 92, 0.75)");
  },
  lilyPads: (b, look) => {
    for (const [x, y, r, turn] of [[-4, 0, 4.6, 0.4], [4, 3, 3.4, 2], [3, -4, 2.8, 4]]) b.leaf(x, y, r, turn, "#4f9145");
    if (look >= 0.4) return;
    b.poly(star(-4, 0, 6, 2.6, 1.2), "#f3dbe6");
    b.circle(-4, 0, 0.8, "#e8c04c");
  },
  snowyStone: (b) => {
    stone(b, 0, 0, 5.5, "#7b828c", "#939aa4");
    b.ellipse(-1, -1.4, 3.9, 2.7, 0.3, "#f7fafc");
  },
  snowyShrub: (b, look) => {
    b.ellipse(1.8, 2.2, 8, 6.8, 0, "rgba(50, 70, 95, 0.3)");
    for (const [x, y, r] of [[-3.6, 1.2, 4.2], [3.6, 1.6, 4], [0.2, -3, 4.4], [0.4, 3, 3.8]]) b.circle(x, y, r, "#38614c");
    // Snow on the leaves, and red berries on half of the shrubs.
    for (const [x, y, r] of [[-4.6, 0, 2.1], [2.9, 0.5, 1.9], [-0.6, -4.2, 2.3], [-0.2, 2.2, 1.4]]) {
      b.circle(x + 0.5, y + 0.5, r, "#bccbd8");
      b.circle(x, y, r, "#f7fafc");
    }
    if (look < 0.5) for (const [x, y] of [[1.7, -0.9], [-1.8, -0.7], [4.9, 3.6], [-2.6, 4.4]]) b.circle(x, y, 0.95, "#c23b3b");
  },
  moss: (b) => {
    for (const [x, y, r] of [[-3, 0, 3.6], [2, -1, 2.8], [1, 3, 2.4]]) b.circle(x, y, r, "rgba(84, 118, 62, 0.7)");
    b.circle(-3, -1, 1.4, "#7c9c58");
  },
  shards: (b) => {
    b.poly([[-6, 3], [-3, -5], [1, 2]], "#171110");
    b.poly([[-6, 3], [-3, -5], [-3, 2]], "#5a4640");
    b.poly([[1, 4], [5, -2], [7, 4]], "#171110");
    b.poly([[1, 4], [5, -2], [4.5, 3.6]], "#4c3a35");
  },
  pine: (b) => pine(b, ["#22492f", "#2c5b3a", "#3b704a"], "#6f9c62"),
  snowyPine: (b) => pine(b, ["#2c4a40", "#36584c", "#3f6557"], "#ffffff", ["#c4d0dc", "#dfe7ef", "#f5f8fb"]),
  deadTree: (b) => {
    deadBranches(b, 3, TREE_SHADOW);
    deadBranches(b, 0, "#7d675a");
    b.circle(-0.8, -0.8, 1.4, "#a08a7a");
  },
};

function canvasBrush(ctx: CanvasRenderingContext2D): Brush {
  const path = (points: readonly Point[]) => {
    ctx.beginPath();
    points.forEach(([x, y], i) => (i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)));
  };
  const fill = (color: string) => {
    ctx.fillStyle = color;
    ctx.fill();
  };
  return {
    circle(x, y, r, color) {
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      fill(color);
    },
    ellipse(x, y, rx, ry, turn, color) {
      ctx.beginPath();
      ctx.ellipse(x, y, rx, ry, turn, 0, Math.PI * 2);
      fill(color);
    },
    line(points, width, color) {
      path(points);
      ctx.lineWidth = width;
      ctx.lineCap = "round";
      ctx.lineJoin = "round";
      ctx.strokeStyle = color;
      ctx.stroke();
    },
    poly(points, color) {
      path(points);
      ctx.closePath();
      fill(color);
    },
    leaf(x, y, r, turn, color) {
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.arc(x, y, r, turn, turn + 5.6);
      ctx.closePath();
      fill(color);
    },
  };
}

/** No decoration reaches further than this from its middle, with its shadow and at its biggest scale (units). */
export const DECORATION_REACH = 30;

/** Draws the decoration in a part of the map, whose top-left corner is at world (x0, y0) and at (0, 0) of `ctx`. */
export function drawDecorations(ctx: CanvasRenderingContext2D, map: GameMap, x0: number, y0: number, width: number, height: number): void {
  const brush = canvasBrush(ctx);
  for (const d of decorationsNear(map, x0, y0, width, height, DECORATION_REACH)) drawDecoration(ctx, brush, d, x0, y0);
}

function drawDecoration(ctx: CanvasRenderingContext2D, brush: Brush, d: Decoration, x0: number, y0: number): void {
  ctx.save();
  ctx.translate(d.x - x0, d.y - y0);
  // Only what has no shadow is mirrored: every shadow falls to the lower right.
  ctx.scale(d.mirrored && !SHADED.has(d.type) ? -d.scale : d.scale, d.scale);
  DECORATION_DRAWINGS[d.type](brush, d.look);
  ctx.restore();
}

const SHADED: ReadonlySet<DecorationType> = new Set<DecorationType>([
  "shrub", "stones", "mushrooms", "mossyStone", "pebbles", "starfish", "driftwood", "snowyStone", "snowyShrub", "pine", "snowyPine", "deadTree",
]);
