import { TILE_SIZE } from "../constants";
import type { GameMap, Terrain } from "../map";

/**
 * The four solo bosses (see Solo bosses in docs/DESIGN.md): one player against one boss, in an arena of its own that is
 * no part of a map of the world. An arena is a small map: floor in the middle, and rock that nobody passes around it. The
 * client paints its own ground over it.
 */

export const SOLO_BOSSES = ["hermit", "wire", "bones", "hour"] as const;
export type SoloBoss = (typeof SOLO_BOSSES)[number];

export function isSoloBoss(value: unknown): value is SoloBoss {
  return (SOLO_BOSSES as readonly unknown[]).includes(value);
}

export const SOLO_BOSS_NAMES: Record<SoloBoss, string> = {
  hermit: "The Tide Hermit",
  wire: "The Living Wire",
  bones: "The Wrong Skeleton",
  hour: "The Stopped Hour",
};

/** What can be built at the Bone Pit, in the order of SKELETONS in the server: everybody may know these, but not out of which bones. */
export const SKELETON_NAMES = ["The Battering Ram", "The Rag Dragon", "The Old King", "The Crawler", "The Winter Bird"] as const;

/** The names of the balls that solo bosses are made of. */
export const SOLO_BODIES: ReadonlySet<string> = new Set([...Object.values(SOLO_BOSS_NAMES), "Empty House", "Wire Ball", "Wire Spear", "Wire Plasma", "Wire Post", "Bone"]);

/** Size of the map of an arena (tiles): the floor with a wide edge around it. */
const WIDTH = 100;
const HEIGHT = 76;
/** The middle of every arena (units): also where the camera stands. */
export const ARENA_MIDDLE = { x: (WIDTH * TILE_SIZE) / 2, y: (HEIGHT * TILE_SIZE) / 2 };
/** What the camera shows of an arena at least (units). */
export const ARENA_VIEW = { width: 780, height: 520 };

/** The shape of a floor: half its width and height, how square it is (2 is an oval), and how its edge waves. */
const SHAPES: Record<SoloBoss, { a: number; b: number; square: number; waves: readonly (readonly [count: number, size: number, turn: number])[] }> = {
  hermit: { a: 366, b: 243, square: 4.5, waves: [[3, 0.018, 0.4], [7, 0.014, 1.3], [13, 0.008, 2]] },
  wire: { a: 366, b: 240, square: 4, waves: [[5, 0.022, 1.1], [9, 0.014, 0.2], [17, 0.007, 1]] },
  bones: { a: 350, b: 222, square: 2.7, waves: [[3, 0.02, 2.2], [8, 0.016, 0.7], [15, 0.008, 0]] },
  hour: { a: 366, b: 242, square: 3.6, waves: [[4, 0.016, 0.9], [11, 0.014, 2.4], [19, 0.007, 0.5]] },
};

/** How far a point is out from the middle of the floor: 1 is its edge. */
export function arenaDepth(boss: SoloBoss, x: number, y: number): number {
  const { a, b, square, waves } = SHAPES[boss];
  const [dx, dy] = [(x - ARENA_MIDDLE.x) / a, (y - ARENA_MIDDLE.y) / b];
  const angle = Math.atan2(dy, dx);
  const edge = 1 + waves.reduce((sum, [count, size, turn]) => sum + size * Math.sin(angle * count + turn), -0.02);
  return (Math.abs(dx) ** square + Math.abs(dy) ** square) ** (1 / square) / edge;
}

/** The point itself, or the closest to it towards the middle where a ball of this size is on the floor. */
export function insideArena(boss: SoloBoss, x: number, y: number, radius: number): { x: number; y: number } {
  const { a, b } = SHAPES[boss];
  const depth = arenaDepth(boss, x, y);
  const most = 1 - radius / Math.min(a, b);
  if (depth <= most) return { x, y };
  return { x: ARENA_MIDDLE.x + ((x - ARENA_MIDDLE.x) * most) / depth, y: ARENA_MIDDLE.y + ((y - ARENA_MIDDLE.y) * most) / depth };
}

/** Where the player begins in every arena, from its middle. */
const STARTS: Record<SoloBoss, readonly [x: number, y: number]> = { hermit: [-190, 10], wire: [0, 90], bones: [-190, 40], hour: [-170, 40] };

function arenaMap(boss: SoloBoss): GameMap {
  const terrain: Terrain[] = [];
  for (let y = 0; y < HEIGHT; y++) {
    for (let x = 0; x < WIDTH; x++) terrain.push(arenaDepth(boss, (x + 0.5) * TILE_SIZE, (y + 0.5) * TILE_SIZE) < 1 ? "ground" : "rock");
  }
  const [x, y] = STARTS[boss];
  const spawn = { type: "playerSpawn" as const, tileX: Math.floor((ARENA_MIDDLE.x + x) / TILE_SIZE), tileY: Math.floor((ARENA_MIDDLE.y + y) / TILE_SIZE) };
  return { width: WIDTH, height: HEIGHT, terrain, markers: [spawn] };
}

export const ARENA_MAPS: Record<SoloBoss, GameMap> = { hermit: arenaMap("hermit"), wire: arenaMap("wire"), bones: arenaMap("bones"), hour: arenaMap("hour") };

/** Which arena this map is, or null. */
export function arenaOf(map: GameMap): SoloBoss | null {
  return SOLO_BOSSES.find((boss) => ARENA_MAPS[boss] === map) ?? null;
}

/** Where the camera stands and how much bigger it draws the world, so that the whole arena is on a screen of this size. `below` and `beside`: pixels at the bottom and on the right that are taken. */
export function arenaCamera(screen: { width: number; height: number }, below = 0, beside = 0): { x: number; y: number; zoom: number } {
  const height = Math.max(1, screen.height - below);
  const zoom = Math.min(Math.max(1, screen.width - beside) / ARENA_VIEW.width, height / ARENA_VIEW.height);
  return { x: ARENA_MIDDLE.x + beside / 2 / zoom, y: ARENA_MIDDLE.y + below / 2 / zoom, zoom };
}
