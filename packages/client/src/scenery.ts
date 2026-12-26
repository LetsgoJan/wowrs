import { MAPS, type GameMap } from "@prymoris/shared";
import { canvasShapes, type Shapes } from "./npcSprites";

/**
 * Drawings on the places of the big map that are only there to look at (see Zones in docs/DESIGN.md): what they are built
 * of, and so what blocks, is in the tiles of the map; this only draws over them, from above.
 */

export const SCENERY_TYPES = [
  "windmill", "tent", "skeleton", "mammoth", "gravestone", "cityGate", "greatTree", "deadTree", "mushroom", "mushroomRing", "moonPool",
  "crystal", "nest", "web", "throne", "altar", "forge", "sigil", "steam",
] as const;
export type SceneryType = (typeof SCENERY_TYPES)[number];

export interface Scenery {
  type: SceneryType;
  /** The middle (units). */
  x: number;
  y: number;
  /** The drawing is about this big from its middle (units). */
  radius: number;
  /** Turned by this angle (radians). */
  angle: number;
  /** The main color, of what comes in more than one. */
  color?: string;
}

/** Scenery with its middle in tiles (so 0.5 is the middle of the first tile). */
const at = (type: SceneryType, x: number, y: number, radius: number, angle = 0, color?: string): Scenery => ({
  type, x: x * 10, y: y * 10, radius, angle, ...(color ? { color } : {}),
});

const TENT_COLORS = ["#c0563b", "#4d7f86", "#8a5a9e", "#c0563b", "#6f8f4a"];

export const SCENERY: readonly Scenery[] = [
  // The Driftmoor Coast.
  at("windmill", 1796.5, 440.5, 62),
  at("skeleton", 1855, 655.4, 210, 0, "#e9e1cf"),
  at("deadTree", 1665.5, 999.5, 60),
  // Eldergrove.
  ...([[-14, -6], [-3, 8], [9, -8], [16, 5], [-13, 9]] as const).map(([x, y], i) => at("mushroom", 455.5 + x, 655.5 + y, 38, i * 1.3, i % 2 ? "#7e57c2" : "#c2463b")),
  at("mushroomRing", 764, 972, 40),
  at("moonPool", 905.5, 700.5, 70),
  at("web", 700, 860, 85),
  at("web", 684, 843, 45, 0.5),
  at("web", 719, 876, 50, 1.1),
  ...([[1245, 932.5], [1251, 932.5], [1257, 932.5], [1263, 932.5], [1269, 932.5], [1275, 932.5], [1251, 939.5], [1275, 939.5], [1257, 946], [1263, 946], [1269, 946], [1275, 946]] as const).map(
    ([x, y], i) => at("gravestone", x, y, 13, (((i * 7) % 5) - 2) * 0.09),
  ),
  // The Great Plain.
  at("greatTree", 75.5, 560.5, 95),
  ...([[-19, -7, 4.4], [9, -14, 4.4], [20, -3, 3.6], [12, 12, 4.4], [-13, 11, 3.6]] as const).map(([x, y, r], i) =>
    // The opening of every tent looks at the fire in the middle.
    at("tent", 250.5 + x, 800.5 + y, r * 10 + 6, Math.atan2(-y, -x), TENT_COLORS[i]),
  ),
  // Stonecrown.
  at("cityGate", 970.5, 23, 55),
  at("throne", 860.5, 433, 36, 0, "#d9a82e"),
  // Frostpeak.
  at("throne", 1895.5, 215, 75, 0, "#a9d8ee"),
  at("crystal", 1217.5, 38.5, 34, 0.2),
  at("crystal", 1231, 37.5, 26, 1.4),
  at("crystal", 1220, 50, 32, 2.3),
  at("crystal", 1232, 51, 18, 0.8),
  at("mammoth", 1672.5, 50.5, 80),
  at("mammoth", 1692.5, 59.5, 80),
  at("mammoth", 1707.5, 49.5, 80),
  at("steam", 1290, 232, 55),
  // The Fire Lands and the Lava Lands.
  at("skeleton", 62, 254, 290, -0.16, "#cfc3ab"),
  at("nest", 715.5, 235.5, 120),
  at("forge", 599.5, 355.5, 36),
  ...([[232, 414], [247, 432], [262, 421], [255, 440], [237, 437]] as const).map(([x, y]) => at("steam", x, y, 32)),
  at("sigil", 525.5, 232.5, 110),
  at("altar", 425.5, 18, 30),
];

/** Points around a circle. */
const around = (count: number, part: (angle: number, i: number) => void) => {
  for (let i = 0; i < count; i++) part((i / count) * Math.PI * 2, i);
};

/** How the scenery is drawn, in units of its radius. What moves is drawn by drawMovingScenery. */
export const SCENERY_DRAWINGS: Record<SceneryType, (s: Shapes, color: string) => void> = {
  // A round tower of stone with a wooden cap; the sails move.
  windmill: (s) => {
    s.circle(0, 0, 1, "#b9b1a3");
    s.circle(0, 0, 0.82, "#cfc8ba");
    around(8, (a) => s.line([0, 0, Math.cos(a) * 0.62, Math.sin(a) * 0.62], 0.05, "#7b4f2b"));
    s.circle(0, 0, 0.62, "#8f5d34");
    around(8, (a) => s.line([0, 0, Math.cos(a) * 0.6, Math.sin(a) * 0.6], 0.04, "#6d4424"));
  },
  // A round tent of cloth in two colors, with its poles in the middle and an opening to the right.
  tent: (s, color) => {
    around(10, (a, i) => {
      const b = a + Math.PI / 5;
      s.poly([0, 0, Math.cos(a), Math.sin(a), Math.cos(b), Math.sin(b)], i % 2 ? "#ead9b5" : color);
    });
    s.poly([0.45, 0, 1.02, -0.26, 1.02, 0.26], "#3e2a17");
    around(3, (a) => s.line([0, 0, Math.cos(a + 0.4) * 0.2, Math.sin(a + 0.4) * 0.2], 0.07, "#5a3a1c"));
    s.circle(0, 0, 0.09, "#3e2a17");
  },
  // A huge animal that lies on its belly: its spine, its ribs, and its skull on the right.
  skeleton: (s, color) => {
    for (let i = 0; i < 7; i++) {
      const x = -0.62 + i * 0.17;
      const reach = 0.42 - Math.abs(i - 3.2) * 0.055;
      for (const side of [-1, 1]) s.line([x, 0, x + 0.05, side * reach * 0.6, x - 0.01, side * reach], 0.04, color);
    }
    s.line([-1, 0.05, -0.7, 0, 0.62, 0], 0.055, color);
    for (let i = 0; i < 12; i++) s.circle(-0.78 + i * 0.12, 0, 0.04, color);
    s.poly([0.6, -0.12, 0.76, -0.17, 1, -0.07, 1, 0.07, 0.76, 0.17, 0.6, 0.12], color);
    for (const side of [-1, 1]) {
      s.circle(0.75, side * 0.085, 0.035, "#2b2118");
      s.line([0.68, side * 0.14, 0.62, side * 0.26, 0.74, side * 0.31], 0.035, color);
    }
  },
  // Short, with broad ribs and big tusks.
  mammoth: (s) => {
    const bone = "#ded8c8";
    for (let i = 0; i < 5; i++) for (const side of [-1, 1]) s.line([-0.75 + i * 0.375, 0, -0.72 + i * 0.375, side * 0.35, -0.62 + i * 0.375, side * 0.76], 0.085, bone);
    s.line([-1.05, 0, 0.8, 0], 0.13, bone);
    for (const side of [-1, 1]) s.line([1.15, side * 0.14, 1.4, side * 0.38, 1.36, side * 0.05], 0.08, "#f6f1e2");
    s.ellipse(1, 0, 0.27, 0.24, bone);
    for (const side of [-1, 1]) s.circle(1.06, side * 0.12, 0.05, "#2b2118");
  },
  gravestone: (s) => {
    s.poly([-0.75, -0.2, -0.45, -0.9, 0.45, -0.9, 0.75, -0.2, 0.75, 1, -0.75, 1], "#5b4a35");
    s.poly([-0.7, -0.45, -0.4, -1, 0.4, -1, 0.7, -0.45, 0.7, -0.1, -0.7, -0.1], "#a09b92");
    s.line([0, -0.85, 0, -0.25], 0.12, "#6d6860");
    s.line([-0.22, -0.65, 0.22, -0.65], 0.12, "#6d6860");
  },
  // Two closed doors of heavy planks with bands of iron and a beam across.
  cityGate: (s) => {
    for (const side of [-1, 1]) {
      s.poly([0, -0.54, side, -0.54, side, 0.54, 0, 0.54], "#6b4527");
      for (let i = 1; i < 4; i++) s.line([side * i * 0.25, -0.5, side * i * 0.25, 0.5], 0.025, "#4a2e18");
      for (const y of [-0.34, 0.34]) {
        s.line([side * 0.06, y, side * 0.95, y], 0.09, "#3f4349");
        for (const x of [0.2, 0.5, 0.8]) s.circle(side * x, y, 0.03, "#8a9098");
      }
      s.circle(side * 0.12, 0.1, 0.06, "#c9a13b");
    }
    s.line([-0.7, 0, 0.7, 0], 0.13, "#8d6038");
  },
  greatTree: (s) => {
    around(5, (a) => s.line([0, 0, Math.cos(a + 0.5) * 0.95, Math.sin(a + 0.5) * 0.95], 0.1, "#5b4023"));
    around(9, (a, i) => s.circle(Math.cos(a) * 0.55, Math.sin(a) * 0.55, 0.33 + (i % 3) * 0.05, i % 2 ? "#3c7a2c" : "#44862f"));
    around(6, (a, i) => s.circle(Math.cos(a + 0.4) * 0.3, Math.sin(a + 0.4) * 0.3, 0.27, i % 2 ? "#569a3a" : "#4c9034"));
    s.circle(-0.08, -0.1, 0.22, "#6bb045");
  },
  // Bare branches, and a rope with a noose on one of them.
  deadTree: (s) => {
    s.circle(0, 0, 0.62, "#57492f");
    around(6, (a, i) => {
      const reach = 0.75 + (i % 3) * 0.12;
      const [x, y] = [Math.cos(a + 0.3), Math.sin(a + 0.3)];
      s.line([0, 0, x * reach * 0.6, y * reach * 0.6, x * reach - y * 0.12, y * reach + x * 0.12], 0.1, "#4b3a2b");
      s.line([x * reach * 0.55, y * reach * 0.55, x * reach * 0.8 + y * 0.25, y * reach * 0.8 - x * 0.25], 0.06, "#4b3a2b");
    });
    s.circle(0, 0, 0.27, "#5d4936");
    s.line([0.42, 0.28, 0.5, 0.62], 0.04, "#d8c08a");
    s.circle(0.52, 0.73, 0.1, "#d8c08a");
    s.circle(0.52, 0.73, 0.055, "#4b3a2b");
  },
  mushroom: (s, color) => {
    s.circle(0, 0, 1, "#eadfc9");
    s.circle(0, 0, 0.93, color);
    for (const [x, y, r] of [[0.1, -0.1, 0.2], [-0.5, -0.25, 0.15], [0.55, 0.2, 0.17], [-0.2, 0.55, 0.14], [0.35, -0.62, 0.12], [-0.62, 0.3, 0.09]]) s.circle(x, y, r, "#f7efd9");
  },
  mushroomRing: (s) => {
    s.translucent();
    s.circle(0, 0, 0.72, "#6a3d8f");
    s.opaque();
    around(11, (a, i) => {
      s.circle(Math.cos(a) * 0.85, Math.sin(a) * 0.85, 0.1 + (i % 3) * 0.025, i % 2 ? "#c2463b" : "#d8c3a0");
      s.circle(Math.cos(a) * 0.85, Math.sin(a) * 0.85, 0.035, "#f7efd9");
    });
  },
  // The moon in the water, also by day.
  moonPool: (s) => {
    s.translucent();
    s.circle(0, 0, 0.6, "#9fd4f5");
    s.circle(0, 0, 0.45, "#c4e8fb");
    s.opaque();
    s.circle(0, 0, 0.3, "#fdfbe6");
    s.circle(0.13, -0.08, 0.23, "#c4e8fb");
    around(7, (a) => s.circle(Math.cos(a) * 0.95, Math.sin(a) * 0.95, 0.05, "#e8f6ff"));
  },
  crystal: (s) => {
    around(6, (a, i) => {
      const reach = 0.7 + (i % 2) * 0.3;
      const [x, y] = [Math.cos(a), Math.sin(a)];
      s.poly([-y * 0.2, x * 0.2, x * reach * 0.6 - y * 0.24, y * reach * 0.6 + x * 0.24, x * reach, y * reach, x * reach * 0.6 + y * 0.24, y * reach * 0.6 - x * 0.24, y * 0.2, -x * 0.2], i % 2 ? "#7fc4ec" : "#b18be0");
      s.line([0, 0, x * reach * 0.85, y * reach * 0.85], 0.04, "#eefaff");
    });
    s.circle(0, 0, 0.2, "#eefaff");
  },
  // Burnt branches woven into a ring, embers inside, with feathers and one egg.
  nest: (s) => {
    around(26, (a, i) => {
      const [x, y] = [Math.cos(a), Math.sin(a)];
      const out = 0.86 + (i % 3) * 0.05;
      s.line([x * out - y * 0.24, y * out + x * 0.24, x * (out - 0.12) + y * 0.24, y * (out - 0.12) - x * 0.24], 0.055, i % 2 ? "#5a3a20" : "#79502c");
    });
    s.translucent();
    s.circle(0, 0, 0.5, "#ff8f2b");
    s.circle(0, 0, 0.32, "#ffc54a");
    s.opaque();
    around(5, (a) => s.ellipse(Math.cos(a + 0.7) * 0.6, Math.sin(a + 0.7) * 0.6, 0.12, 0.035, "#f4511e", a * 2));
    s.ellipse(0, 0, 0.13, 0.17, "#fff0c2");
    for (const [x, y] of [[-0.04, -0.06], [0.05, 0.02], [-0.02, 0.09]]) s.circle(x, y, 0.02, "#e65100");
  },
  web: (s) => {
    s.translucent();
    around(9, (a) => s.line([0, 0, Math.cos(a), Math.sin(a)], 0.02, "#eef2f4"));
    for (const r of [0.22, 0.42, 0.62, 0.82]) {
      const ring: number[] = [];
      // The threads hang inwards between two spokes.
      for (let i = 0; i <= 18; i++) ring.push(Math.cos((i / 18) * Math.PI * 2) * r * (i % 2 ? 0.88 : 1), Math.sin((i / 18) * Math.PI * 2) * r * (i % 2 ? 0.88 : 1));
      s.line(ring, 0.016, "#eef2f4");
    }
    s.opaque();
  },
  // Seen from above, with its back to the north.
  throne: (s, color) => {
    s.poly([-0.85, -0.6, 0.85, -0.6, 0.85, 0.75, -0.85, 0.75], "#6f7681");
    s.poly([-0.6, -0.35, 0.6, -0.35, 0.6, 0.62, -0.6, 0.62], color);
    s.poly([-0.85, -0.95, -0.5, -0.8, -0.25, -1, 0, -0.82, 0.25, -1, 0.5, -0.8, 0.85, -0.95, 0.85, -0.42, -0.85, -0.42], color);
    for (const side of [-1, 1]) {
      s.poly([side * 0.62, -0.42, side * 0.9, -0.42, side * 0.9, 0.5, side * 0.62, 0.5], color);
      s.circle(side * 0.76, 0.5, 0.15, color);
    }
    s.circle(0, -0.68, 0.1, "#e5533d");
  },
  altar: (s) => {
    s.poly([-1, -0.65, -0.8, -0.8, 0.8, -0.8, 1, -0.65, 1, 0.65, 0.8, 0.8, -0.8, 0.8, -1, 0.65], "#1d1a26");
    s.poly([-0.75, -0.5, 0.75, -0.5, 0.75, 0.5, -0.75, 0.5], "#2f2a3f");
    s.line([0, -0.38, 0.36, 0.26, -0.36, 0.26, 0, -0.38], 0.07, "#e040fb");
    s.circle(0, 0.04, 0.09, "#f6c6ff");
    for (const x of [-0.85, 0.85]) s.circle(x, 0, 0.08, "#ff7043");
  },
  // An anvil on a block, with a hammer and glowing iron.
  forge: (s) => {
    s.poly([-1, -0.75, 1, -0.75, 1, 0.75, -1, 0.75], "#4b4340");
    s.poly([-0.85, -0.12, -0.4, -0.32, 0.55, -0.32, 0.55, 0.32, -0.4, 0.32, -0.85, 0.12], "#7d858d");
    s.poly([-0.35, -0.2, 0.45, -0.2, 0.45, 0.2, -0.35, 0.2], "#99a2ab");
    s.line([-0.25, 0.05, 0.3, 0.05], 0.1, "#ff8f2b");
    s.line([0.2, 0.62, 0.75, 0.3], 0.09, "#7b4f2b");
    s.poly([0.6, 0.18, 0.78, 0.08, 0.95, 0.36, 0.77, 0.46], "#5f666e");
  },
  // A mark burnt into the floor of the arena.
  sigil: (s) => {
    s.translucent();
    for (const r of [0.98, 0.84]) {
      const ring: number[] = [];
      around(41, (_, i) => ring.push(Math.cos((i / 40) * Math.PI * 2) * r, Math.sin((i / 40) * Math.PI * 2) * r));
      s.line(ring, 0.025, "#ff7a1a");
    }
    const star: number[] = [];
    for (let i = 0; i <= 7; i++) star.push(Math.cos((i * 3 * Math.PI * 2) / 7 - Math.PI / 2) * 0.84, Math.sin((i * 3 * Math.PI * 2) / 7 - Math.PI / 2) * 0.84);
    s.line(star, 0.025, "#ff9c3a");
    s.opaque();
  },
  // Wet stones around a hole; the steam itself moves.
  steam: (s) => around(7, (a, i) => s.circle(Math.cos(a) * 0.95, Math.sin(a) * 0.95, 0.07 + (i % 3) * 0.03, "#8d8a86")),
};

/** The scenery that can be seen, the sails of a mill included. */
function inSight(map: GameMap, camX: number, camY: number, width: number, height: number): readonly Scenery[] {
  if (map !== MAPS.town) return [];
  return SCENERY.filter((o) => Math.abs(o.x - camX) <= width / 2 + o.radius * 2 && Math.abs(o.y - camY) <= height / 2 + o.radius * 2);
}

/** Draws the scenery, in world coordinates, as a part of the terrain. */
export function drawScenery(ctx: CanvasRenderingContext2D, map: GameMap, camX: number, camY: number, width: number, height: number): void {
  for (const o of inSight(map, camX, camY, width, height)) {
    ctx.save();
    ctx.translate(o.x, o.y);
    ctx.rotate(o.angle);
    ctx.scale(o.radius, o.radius);
    SCENERY_DRAWINGS[o.type](canvasShapes(ctx, 1.2 / o.radius, "#2b2118"), o.color ?? "#c0563b");
    ctx.restore();
  }
}

/** One turn of the sails of a mill (ms). */
const MILL_TURN_MS = 14_000;
/** A puff of steam rises and fades for this long (ms). */
const PUFF_MS = 2_600;
const PUFFS = 5;

/** What moves of the scenery, every frame: the sails of the mill, and steam. Only visual, the same for everyone. */
export function drawMovingScenery(ctx: CanvasRenderingContext2D, map: GameMap, camX: number, camY: number, width: number, height: number, timeMs: number): void {
  for (const o of inSight(map, camX, camY, width, height)) {
    if (o.type !== "windmill" && o.type !== "steam") continue;
    ctx.save();
    ctx.translate(o.x, o.y);
    if (o.type === "windmill") {
      ctx.scale(o.radius, o.radius);
      ctx.rotate(((timeMs % MILL_TURN_MS) / MILL_TURN_MS) * Math.PI * 2);
      const s = canvasShapes(ctx, 1.2 / o.radius, "#2b2118");
      for (let i = 0; i < 4; i++) {
        s.poly([0.3, 0.04, 1.6, 0.04, 1.6, 0.36, 0.3, 0.26], "#efe6cf");
        for (const x of [0.6, 0.95, 1.3]) s.line([x, 0.05, x, 0.3], 0.025, "#8b6b45");
        s.line([0, 0, 1.65, 0], 0.08, "#6d4424");
        ctx.rotate(Math.PI / 2);
      }
      s.circle(0, 0, 0.14, "#4a2e18");
    } else {
      for (let i = 0; i < PUFFS; i++) {
        const phase = ((timeMs + o.x * 7 + (i * PUFF_MS) / PUFFS) % PUFF_MS) / PUFF_MS;
        ctx.beginPath();
        ctx.arc(Math.sin(i * 2.4 + phase * 2) * o.radius * 0.35, (0.2 - phase) * o.radius, o.radius * (0.15 + 0.35 * phase), 0, Math.PI * 2);
        ctx.fillStyle = `rgba(240, 244, 246, ${0.4 * (1 - phase)})`;
        ctx.fill();
      }
    }
    ctx.restore();
  }
}
