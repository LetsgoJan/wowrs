import type { Element } from "./elements";

/**
 * The layout of Frelyord (see Frelyord in docs/DESIGN.md): a round island with a meadow in the middle and seven
 * biomes around it like the slices of a pie, one per element, each with its altar deep inside. Ridges between the
 * biomes keep them apart: a biome is only entered from the meadow. scripts/generateFrelyord.ts draws the map
 * from this; the zones (and the tests) use it too. All in tiles.
 */

export const FRELYORD_CENTER = { x: 400, y: 400 } as const;
/** The meadow in the middle: no biome, no NPCs. */
export const MEADOW_RADIUS = 46;
/** The altars stand this far from the center, in the middle of their biome. */
export const ALTAR_DISTANCE = 335;

/** The biomes, clockwise from the north. Each is a slice of the island around its own direction. */
export const FRELYORD_BIOMES = [
  { element: "water", zone: "The Shattered Isles" },
  { element: "steam", zone: "Mistmire" },
  { element: "nature", zone: "The Thornwood" },
  { element: "fire", zone: "The Cinderfields" },
  { element: "lava", zone: "The Ashen Peaks" },
  { element: "earth", zone: "Giant's Reach" },
  { element: "ice", zone: "The Rimefrost" },
] as const satisfies readonly { element: Element; zone: string }[];

export type FrelyordBiome = (typeof FRELYORD_BIOMES)[number]["element"];

const SLICE = (Math.PI * 2) / FRELYORD_BIOMES.length;

/** The direction (radians, clockwise from the north) of the middle of biome `i`. */
export function biomeDirection(i: number): number {
  return i * SLICE;
}

/** The direction of the border between biome `i` and biome `i + 1`, at this distance from the center: it wanders a little. */
export function borderDirection(i: number, distance: number): number {
  return (i + 0.5) * SLICE + 0.07 * Math.sin(distance / 23 + i * 1.7) + 0.035 * Math.sin(distance / 9 + i * 2.9);
}

/** A point (tiles) at this direction and distance from the center. */
export function polarPoint(direction: number, distance: number): { x: number; y: number } {
  return { x: FRELYORD_CENTER.x + Math.sin(direction) * distance, y: FRELYORD_CENTER.y - Math.cos(direction) * distance };
}

/** Direction (clockwise from the north, 0 to 2 pi) and distance of a point (tiles) from the center. */
export function polarOf(x: number, y: number): { direction: number; distance: number } {
  const dx = x - FRELYORD_CENTER.x;
  const dy = y - FRELYORD_CENTER.y;
  let direction = Math.atan2(dx, -dy);
  if (direction < 0) direction += Math.PI * 2;
  return { direction, distance: Math.hypot(dx, dy) };
}

/** The angle from a to b, between -pi and pi. */
function angleBetween(a: number, b: number): number {
  let d = (b - a) % (Math.PI * 2);
  if (d > Math.PI) d -= Math.PI * 2;
  if (d < -Math.PI) d += Math.PI * 2;
  return d;
}

/**
 * Where a point (tiles) is: in which biome (its index), how far from the center, where across the biome (-1 at the
 * border before it, clockwise, to 1 at the border after it), and how far (tiles) from the nearest border.
 */
export function biomeAt(x: number, y: number): { biome: number; distance: number; across: number; toBorder: number } {
  const { direction, distance } = polarOf(x, y);
  const n = FRELYORD_BIOMES.length;
  for (let i = 0; i < n; i++) {
    const before = borderDirection((i + n - 1) % n, distance);
    const after = borderDirection(i, distance);
    const width = angleBetween(before, after);
    const into = angleBetween(before, direction);
    if (into >= 0 && into < width) {
      const fromBefore = into * distance;
      const fromAfter = (width - into) * distance;
      return { biome: i, distance, across: (into / width) * 2 - 1, toBorder: Math.min(fromBefore, fromAfter) };
    }
  }
  return { biome: 0, distance, across: 0, toBorder: 0 };
}

/** Where the altar of biome `i` stands (tile). */
export function altarTile(i: number): { x: number; y: number } {
  const p = polarPoint(biomeDirection(i), ALTAR_DISTANCE);
  return { x: Math.round(p.x), y: Math.round(p.y) };
}

/** The outline of the zone of biome `i` (tiles): from the edge of the meadow along both borders out to sea. */
export function biomeOutline(i: number): [number, number][] {
  const n = FRELYORD_BIOMES.length;
  const line = (border: number) => {
    const points: [number, number][] = [];
    for (let d = MEADOW_RADIUS; d <= 420; d += 6) {
      const p = polarPoint(borderDirection(border, d), d);
      const clamp = (v: number) => Math.min(800, Math.max(0, Math.round(v)));
      points.push([clamp(p.x), clamp(p.y)]);
    }
    return points;
  };
  const before = line((i + n - 1) % n);
  const after = line(i);
  return [...before, ...after.reverse()];
}
