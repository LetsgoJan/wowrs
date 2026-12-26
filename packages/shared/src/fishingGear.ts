import { BATTLE_MAP } from "./fortyPaces";
import { tileCenter, type GameMap } from "./map";
import { TOWN_MAP } from "./maps";
import type { Circle } from "./movement";

/**
 * What lies around in the fishing village of the Driftmoor Coast (see Driftmoor Coast in docs/DESIGN.md): boats, nets, fish
 * that hang to dry, and so on. Nothing can move through the boats, the racks with fish, the lobster pots, and the baskets
 * and barrels; everything walks over the rest.
 */

export type GearType = "boat" | "netRack" | "net" | "fishRack" | "pots" | "baskets" | "anchor" | "buoy" | "rope";

export interface Gear {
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
  at("boat", 1863, 951, 205, BLUE),
  at("boat", 1860, 961, 190, WHITE),
  at("boat", 1861, 1000, 160, GREEN),
  // In the water, tied to the pier.
  at("boat", 1878, 973, 4, RED),
  at("boat", 1879, 985, 176, BLUE),
  at("buoy", 1882, 966),
  at("buoy", 1886, 990),
  at("buoy", 1883, 996),
  // Nets: hung up to dry on the beach, and spread on the grass to mend.
  at("netRack", 1856, 968, 80),
  at("netRack", 1852, 987, 70),
  at("net", 1817, 992, 12),
  at("net", 1834, 946, -8),
  // Fish that dry in the wind.
  at("fishRack", 1805, 965, 90),
  at("fishRack", 1810, 965, 90),
  at("fishRack", 1815, 965, 90),
  // With room for the Tide Warden all around it, so that nobody is safe from him behind it.
  at("fishRack", 1836, 980),
  // On the beach and the pier. The way of the sea monsters from the sea to the village stays free.
  at("pots", 1882, 978),
  at("baskets", 1850, 981),
  at("baskets", 1826, 963, 30),
  at("baskets", 1852, 995, 90),
  at("rope", 1872, 977),
  at("anchor", 1839, 957, 35),
];

/**
 * The shape of the gear that blocks, as circles around the middle of the object before it is turned: [x, y, radius].
 * The circles of a long object overlap so much that a ball slides evenly along it.
 */
const BLOCKING_SHAPES: Partial<Record<GearType, readonly (readonly [x: number, y: number, radius: number])[]>> = {
  boat: [[-19, 0, 13], [-10, 0, 13], [-1, 0, 13], [8, 0, 13], [16, 0, 11], [23, 0, 8], [30, 0, 5]],
  fishRack: [[-16, 0, 12], [-8, 0, 12], [0, 0, 12], [8, 0, 12], [16, 0, 12]],
  pots: [[-10, -5, 8], [9, -6, 8], [0, 9, 8]],
  baskets: [[-8, 0, 9], [9, -6, 6.5], [9, 8, 6.5]],
};

/** The circles of one object that nothing can move through; none when everything walks over it. */
export function gearShape(g: Gear): Circle[] {
  const [cos, sin] = [Math.cos(g.angle), Math.sin(g.angle)];
  return (BLOCKING_SHAPES[g.type] ?? []).map(([x, y, radius]) => ({ x: g.x + x * cos - y * sin, y: g.y + x * sin + y * cos, radius }));
}

/**
 * The space between the three racks with fish that stand next to each other blocks too: together they are one rectangle.
 * A player fits between them and the Tide Warden does not, so it would be safe from him there.
 */
const BETWEEN_RACKS = [1806.25, 1807.5, 1808.75, 1811.25, 1812.5, 1813.75].flatMap((tileX) => gearShape(at("fishRack", tileX, 965, 90)));

/** The gear that blocks, also in the copy of the village where a player fights the sea. */
export function gearObstacles(map: GameMap): Circle[] {
  return map === TOWN_MAP || map === BATTLE_MAP ? [...FISHING_GEAR.flatMap(gearShape), ...BETWEEN_RACKS] : [];
}
