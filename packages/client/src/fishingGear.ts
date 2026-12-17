import { MAPS, tileCenter, type GameMap } from "@wowrs/shared";
import { canvasShapes, type Shapes } from "./npcSprites";

/**
 * What lies around in the fishing village of the Driftmoor Coast (see Driftmoor Coast in docs/DESIGN.md): boats, nets, fish
 * that hang to dry, and so on. Only to look at: everything can walk through it, so it changes nothing in the fight there.
 * Drawn from above with simple shapes, in world units around the middle of the object.
 */

type GearType = "boat" | "netRack" | "net" | "fishRack" | "pots" | "baskets" | "anchor" | "buoy" | "rope";

interface Gear {
  type: GearType;
  x: number;
  y: number;
  /** How it is turned (radians). */
  angle: number;
  /** The paint of a boat. */
  color: string;
}

const at = (type: GearType, tileX: number, tileY: number, degrees = 0, color = ""): Gear => ({
  type,
  x: tileCenter(tileX),
  y: tileCenter(tileY),
  angle: (degrees * Math.PI) / 180,
  color,
});

const [BLUE, RED, GREEN, WHITE] = ["#3f6f94", "#a5473a", "#4f7d5a", "#d9d3c3"];

export const FISHING_GEAR: readonly Gear[] = [
  // Pulled up onto the beach, with the bow to the village.
  at("boat", 883, 951, 205, BLUE),
  at("boat", 880, 961, 190, WHITE),
  at("boat", 878, 991, 172, RED),
  at("boat", 881, 1000, 160, GREEN),
  // In the water, tied to the pier.
  at("boat", 898, 973, 4, RED),
  at("boat", 899, 985, 176, BLUE),
  at("buoy", 902, 966),
  at("buoy", 906, 990),
  at("buoy", 903, 996),
  // Nets: hung up to dry on the beach, and spread on the grass to mend.
  at("netRack", 876, 968, 80),
  at("netRack", 872, 987, 70),
  at("net", 837, 992, 12),
  at("net", 854, 946, -8),
  // Fish that dry in the wind.
  at("fishRack", 825, 970, 90),
  at("fishRack", 830, 970, 90),
  at("fishRack", 835, 970, 90),
  at("fishRack", 850, 996, 90),
  // At the start of the pier, and on it.
  at("pots", 877, 984, 10),
  at("pots", 885, 977),
  at("baskets", 873, 976),
  at("baskets", 846, 963, 30),
  at("baskets", 888, 980, 90),
  at("rope", 892, 977),
  at("anchor", 859, 957, 35),
];

const WOOD = "#8a5a30";
const DARK_WOOD = "#553a22";

/** The threads of a net over a rectangle of w x h: slanted lines both ways. */
function mesh(s: Shapes, w: number, h: number, step: number, color: string): void {
  for (let d = -(w + h) / 2 + step; d < (w + h) / 2; d += step) {
    for (const way of [-1, 1]) {
      // The line x + way * y = d, within the rectangle.
      const from = Math.max(-h / 2, way * (d - (way * w) / 2));
      const to = Math.min(h / 2, way * (d + (way * w) / 2));
      if (from < to) s.line([d - way * from, from, d - way * to, to], 1, color);
    }
  }
}

function fish(s: Shapes, x: number, y: number, color: string): void {
  s.poly([x, y + 4, x - 2.5, y + 8, x + 2.5, y + 8], color);
  s.ellipse(x, y, 2.2, 5, color);
}

const DRAWINGS: Record<GearType, (s: Shapes, color: string) => void> = {
  boat: (s, color) => {
    // The hull with a pointed bow (+x), the inside, three benches and two oars.
    s.poly([-32, -10, -26, -13, 8, -14, 24, -9, 36, 0, 24, 9, 8, 14, -26, 13, -32, 10], color);
    s.poly([-28, -8, -24, -10, 8, -11, 21, -7, 30, 0, 21, 7, 8, 11, -24, 10, -28, 8], "#6d4c2f");
    for (const x of [-19, -2, 14]) s.poly([x - 3, -10, x + 3, -10, x + 3, 10, x - 3, 10], WOOD);
    for (const side of [-1, 1]) {
      s.line([-24, side * 4, 16, side * 5.5], 1.8, "#c9a36a");
      s.ellipse(-22, side * 4, 5, 2, "#c9a36a");
    }
  },
  netRack: (s) => {
    s.line([-34, 0, 34, 0], 2.5, WOOD);
    mesh(s, 64, 20, 6, "#47706e");
    for (const x of [-34, 0, 34]) s.circle(x, 0, 3, DARK_WOOD);
    for (let x = -28; x <= 28; x += 14) s.circle(x, 10, 2, "#c8743a");
  },
  net: (s) => {
    mesh(s, 62, 40, 6, "#e3dabb");
    s.line([-31, -20, 31, -20, 31, 20, -31, 20, -31, -20], 1.6, "#a8996f");
    for (let x = -31; x <= 31; x += 12.4) s.circle(x, -20, 2.3, "#c8743a");
  },
  fishRack: (s) => {
    for (const y of [-9, 9]) s.line([-26, y, 26, y], 2, WOOD);
    for (const y of [-9, 9]) for (let i = 0; i < 7; i++) fish(s, -21 + i * 7, y + 1, i % 3 === 1 ? "#b9a88a" : "#93a5ae");
    for (const x of [-27, 27]) {
      s.line([x, -12, x, 12], 2.5, DARK_WOOD);
      for (const y of [-11, 11]) s.circle(x, y, 2.5, DARK_WOOD);
    }
  },
  pots: (s) => {
    // Three lobster pots: slats around a dark inside.
    for (const [x, y] of [[-10, -5], [9, -6], [0, 9]]) {
      s.poly([x - 8, y - 6, x + 8, y - 6, x + 8, y + 6, x - 8, y + 6], "#3a2a1a");
      for (const dx of [-6, -2, 2, 6]) s.line([x + dx, y - 5, x + dx, y + 5], 1.3, "#b08a55");
      s.line([x - 7, y, x + 7, y], 1.3, "#b08a55");
    }
  },
  baskets: (s) => {
    // A basket full of fish, an empty one and a barrel.
    s.circle(-8, 0, 9, "#b08a55");
    s.circle(-8, 0, 7, "#5d4426");
    for (const [x, y, turn] of [[-11, -1, 0.5], [-6, -2, -0.4], [-8, 3, 0.1]]) s.ellipse(x, y, 4.5, 1.8, "#a9bac2", turn);
    s.circle(9, -6, 6.5, "#b08a55");
    s.circle(9, -6, 4.5, "#5d4426");
    s.circle(9, 8, 6.5, DARK_WOOD);
    s.circle(9, 8, 5, WOOD);
  },
  anchor: (s) => {
    s.line([0, -14, 0, 14], 3.5, "#3d464c");
    s.line([-8, -8, 8, -8], 3, DARK_WOOD);
    s.line([-13, 5, -9, 11, 0, 14, 9, 11, 13, 5], 3.5, "#3d464c");
    s.circle(0, -16, 3.5, "#3d464c");
  },
  buoy: (s) => {
    s.circle(0, 0, 6, "#c0392b");
    s.circle(0, 0, 3.8, "#f3ead0");
    s.circle(0, 0, 1.5, DARK_WOOD);
  },
  rope: (s) => {
    for (const r of [8, 5.5, 3]) s.circle(0, 0, r, "#c2a878");
  },
};

/** No object reaches further than this from its middle (units). */
const GEAR_REACH = 50;

/** Draws the gear of the fishing village in the part of the map that is in view (around the camera, in units). */
export function drawFishingGear(ctx: CanvasRenderingContext2D, map: GameMap, camX: number, camY: number, width: number, height: number): void {
  if (map !== MAPS.town) return;
  for (const g of FISHING_GEAR) {
    if (Math.abs(g.x - camX) > width / 2 + GEAR_REACH || Math.abs(g.y - camY) > height / 2 + GEAR_REACH) continue;
    ctx.save();
    ctx.translate(g.x, g.y);
    ctx.rotate(g.angle);
    DRAWINGS[g.type](canvasShapes(ctx, 1, "#2b2118"), g.color);
    ctx.restore();
  }
}
