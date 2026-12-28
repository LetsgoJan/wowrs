import { SOLO_BODIES } from "./solo/arenas";
import { TILE_SIZE } from "./constants";
import { terrainAt } from "./map";
import { TOWN_MAP } from "./maps";

/**
 * The boss of Eldergrove (see The Eldergrove Ancient in docs/DESIGN.md): what both the server and the client need to
 * know. The fight itself is on the server (eldergroveBoss.ts).
 */

/** The tree in the middle of the forest while it is asleep: scenery that blocks the way. */
export const ANCIENT_TREE = "Ancient Tree";
export const ELDERGROVE_ANCIENT = "Eldergrove Ancient";
/** One of the five branches of the second phase. */
export const ANCIENT_BRANCH = "Ancient Branch";
/** The three ents that keep the tree asleep. */
export const ANCIENT_ENT = "Ancient Ent";
export const ELDERGROVE_BOSS_NAMES: readonly string[] = [ANCIENT_TREE, ELDERGROVE_ANCIENT, ANCIENT_BRANCH, ANCIENT_ENT];

/** From the last Ancient Ent until the tree wakes up (ms). */
export const ANCIENT_WAKE_MS = 10_000;
/** Its element changes this often (ms). */
export const ANCIENT_ELEMENT_MS = 7000;

/** The open place around the tree: the light grass has its own shape, but this circle is open everywhere. The tree walks in it. */
export const GROVE = { x: 842.5 * TILE_SIZE, y: 824.5 * TILE_SIZE, radius: 43 * TILE_SIZE } as const;
/** Who fights is on the light grass of the grove or at most this far from it, so that nobody steps out of the fight by accident. */
export const GROVE_MARGIN = 50;
/** The radius of the tree, asleep and awake. */
export const ANCIENT_RADIUS = 70;

/** The phases of the fight: the ball's `phase`. */
export const TRUNK_PHASE = 0;
export const BRANCH_PHASE = 1;
export const FIRE_PHASE = 2;

/** How far from the middle of the tree the shaking ground hurts, per phase (0: it does not shake). */
export const SHAKE_RANGES: readonly number[] = [200, 100, 0];

/** The weak spot of the last phase: a circle on the edge of the tree, at the angle `angle`. A swing has to touch it. */
export const WEAK_SPOT_RADIUS = 16;
export function weakSpotCircle(tree: { x: number; y: number; radius: number }, angle: number): { x: number; y: number; radius: number } {
  return { x: tree.x + Math.cos(angle) * tree.radius * 0.9, y: tree.y + Math.sin(angle) * tree.radius * 0.9, radius: WEAK_SPOT_RADIUS };
}

let groveTiles: Set<number> | null = null;

/** The tiles of the grove (as y * map width + x): the light grass around the tree, and the path over it. */
function tilesOfGrove(): Set<number> {
  if (groveTiles) return groveTiles;
  const tiles = new Set<number>();
  const isGrove = (x: number, y: number) => {
    const terrain = terrainAt(TOWN_MAP, x, y);
    return terrain === "lightGrass" || (terrain === "ground" && Math.hypot((x + 0.5) * TILE_SIZE - GROVE.x, (y + 0.5) * TILE_SIZE - GROVE.y) <= GROVE.radius);
  };
  const todo = [[Math.floor(GROVE.x / TILE_SIZE), Math.floor(GROVE.y / TILE_SIZE)]];
  while (todo.length > 0) {
    const [x, y] = todo.pop()!;
    const tile = y * TOWN_MAP.width + x;
    if (tiles.has(tile) || !isGrove(x, y)) continue;
    tiles.add(tile);
    todo.push([x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]);
  }
  return (groveTiles = tiles);
}

/** Is this place in the arena of the grove (measured to the middle of a ball)? The arena has the shape of the light grass, GROVE_MARGIN larger. */
export function inGrove(at: { x: number; y: number }): boolean {
  if (Math.hypot(at.x - GROVE.x, at.y - GROVE.y) <= GROVE.radius) return true;
  const tiles = tilesOfGrove();
  const tileOf = (v: number) => Math.floor(v / TILE_SIZE);
  for (let y = tileOf(at.y - GROVE_MARGIN); y <= tileOf(at.y + GROVE_MARGIN); y++) {
    for (let x = tileOf(at.x - GROVE_MARGIN); x <= tileOf(at.x + GROVE_MARGIN); x++) {
      if (!tiles.has(y * TOWN_MAP.width + x)) continue;
      // To the nearest point of the tile.
      const dx = at.x - Math.min(Math.max(at.x, x * TILE_SIZE), (x + 1) * TILE_SIZE);
      const dy = at.y - Math.min(Math.max(at.y, y * TILE_SIZE), (y + 1) * TILE_SIZE);
      if (Math.hypot(dx, dy) <= GROVE_MARGIN) return true;
    }
  }
  return false;
}

/** Is this NPC in the way of who walks? Not the branches, that swing over the ground, and not the solo bosses, that run and leap over the player. */
export function blocksWay(npc: { name: string }): boolean {
  return npc.name !== ANCIENT_BRANCH && !SOLO_BODIES.has(npc.name);
}
