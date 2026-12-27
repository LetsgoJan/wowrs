import {
  ANCIENT_RADIUS,
  BLOCKING_TERRAINS,
  BODY_PLACE,
  CART_PLACE,
  FISHING_GEAR,
  HOLD_PLACE,
  TILE_SIZE,
  WORN_SPOT,
  mapLandmarks,
  mapObstacles,
  mapScenery,
  sceneryShape,
  terrainAt,
  tileCenter,
  type GameMap,
  type Terrain,
} from "@prymoris/shared";
import { hash2 } from "./grassTexture";
import { valueNoise } from "./rockTexture";

/**
 * Where the decoration of the maps is (see Decoration in docs/DESIGN.md): plants, stones and trees that are only
 * there to look at. Everything is derived from the position, so it is the same for everyone. Low decoration lies on
 * terrain that can be walked on; trees only stand where nobody can walk, so they never seem to block a way.
 */

export const LOW_DECORATIONS = [
  "flowers", "shrub", "stones", "fern", "mushrooms", "mossyStone", "pebbles", "dryGrass", "beachGrass", "starfish",
  "driftwood", "seaweed", "lilyPads", "snowyStone", "snowyShrub", "moss", "shards",
] as const;
export const TREE_DECORATIONS = ["pine", "snowyPine", "deadTree"] as const;
export type DecorationType = (typeof LOW_DECORATIONS)[number] | (typeof TREE_DECORATIONS)[number];

export interface Decoration {
  type: DecorationType;
  /** World position of its middle. */
  x: number;
  y: number;
  /** How many times its normal size. */
  scale: number;
  /** 0 to 1: which look it has (e.g. the color of flowers). */
  look: number;
  mirrored: boolean;
}

/** Every square cell of this size (world units) has at most one decoration. */
export const DECORATION_CELL = 4 * TILE_SIZE;
/** A decoration stays this far from the edge of its cell. */
const CELL_MARGIN = 4;

/** What lies on a terrain (a type that is in the list twice is there twice as often), and the chance per cell. */
const KINDS: Partial<Record<Terrain, { chance: number; types: readonly DecorationType[] }>> = {
  grass: { chance: 0.3, types: ["flowers", "flowers", "shrub", "stones"] },
  lightGrass: { chance: 0.3, types: ["flowers", "flowers", "flowers", "stones", "shrub"] },
  darkGrass: { chance: 0.3, types: ["fern", "fern", "mushrooms", "mossyStone"] },
  ground: { chance: 0.14, types: ["pebbles", "pebbles", "dryGrass"] },
  sand: { chance: 0.16, types: ["beachGrass", "starfish", "driftwood", "pebbles"] },
  dune: { chance: 0.1, types: ["shrub", "driftwood", "stones"] },
  shingle: { chance: 0.14, types: ["driftwood", "driftwood", "starfish"] },
  heath: { chance: 0.12, types: ["stones", "mossyStone"] },
  moss: { chance: 0.3, types: ["mushrooms", "mushrooms", "mossyStone"] },
  drySteppe: { chance: 0.12, types: ["stones", "stones", "shrub"] },
  ashGround: { chance: 0.08, types: ["stones"] },
  mudflat: { chance: 0.1, types: ["driftwood", "starfish", "pebbles"] },
  shallowWater: { chance: 0.2, types: ["seaweed"] },
  stone: { chance: 0.16, types: ["moss", "moss", "stones"] },
  snow: { chance: 0.16, types: ["snowyStone", "snowyShrub"] },
  snowyGround: { chance: 0.2, types: ["snowyStone", "snowyShrub"] },
  hotFloor: { chance: 0.16, types: ["shards"] },
  cinderField: { chance: 0.06, types: ["shards"] },
  superHotFloor: { chance: 0.12, types: ["shards"] },
  rock: { chance: 0.75, types: ["pine"] },
  snowyMountain: { chance: 0.7, types: ["snowyPine"] },
  inactiveVolcano: { chance: 0.45, types: ["deadTree"] },
};

/** Groups of decoration are about this big (world units). */
const GROUP_SIZE = 220;
/** The chance per cell of a lone tree, outside the groups. */
const LONE_TREE_CHANCE = 0.06;
/** This many tiles around a decoration have its own terrain. */
export const LOW_MARGIN_TILES = 1;
export const TREE_MARGIN_TILES = 2;
/** Tree crowns and boulders at the edge of these hang over the terrain next to it: low decoration stays this many tiles away. */
export const OVERHANGING: ReadonlySet<Terrain> = new Set<Terrain>(["forest", "swampWood", "thornScrub", "birchWood", "pineWood", "ancientWood", "charredWood", "rock", "chalkCliff", "snowyMountain", "inactiveVolcano", "activeVolcano", "basaltColumns", "snowyPineWood", "icefall", "layeredRock", "masonry"]);
export const OVERHANG_TILES = 3;
/** Shallow water with dark grass within this many tiles is a marsh: it has lily pads. */
const MARSH_TILES = 6;

/** Free space around a spawn, altar or work place, from its middle, and around everything else that stands on the map, from its edge. */
export const MARKER_SPACE = 35;
const OBJECT_SPACE = 15;
/** Free space around the middle of the gear of the fishing village: a boat is the longest. */
const GEAR_SPACE = 45;

interface Circle {
  x: number;
  y: number;
  radius: number;
}

const keepFreeCache = new WeakMap<GameMap, Circle[]>();

/** The circles in which no decoration lies, so it never hides or looks like something that matters. */
export function keptFree(map: GameMap): Circle[] {
  let circles = keepFreeCache.get(map);
  if (!circles) {
    circles = [
      ...map.markers.map((m) => ({
        x: tileCenter(m.tileX),
        y: tileCenter(m.tileY),
        radius: m.type === "ancientTree" ? ANCIENT_RADIUS + OBJECT_SPACE : MARKER_SPACE,
      })),
      // The rest only stands on the town map, but a circle too many on another map does no harm.
      ...[...mapObstacles(map), ...mapScenery(map).filter((o) => !sceneryShape(o).length).map(({ x, y, scale }) => ({ x, y, radius: 20 * scale })), ...mapLandmarks(map), HOLD_PLACE, BODY_PLACE, CART_PLACE, WORN_SPOT].map(({ x, y, radius }) => ({
        x,
        y,
        radius: radius + OBJECT_SPACE,
      })),
      ...FISHING_GEAR.map(({ x, y }) => ({ x, y, radius: GEAR_SPACE })),
    ];
    keepFreeCache.set(map, circles);
  }
  return circles;
}

/** Do all tiles within `reach` tiles of a tile (diagonally too) have this terrain? */
function surroundedBy(map: GameMap, tileX: number, tileY: number, reach: number, terrain: Terrain): boolean {
  for (let dy = -reach; dy <= reach; dy++) {
    for (let dx = -reach; dx <= reach; dx++) if (terrainAt(map, tileX + dx, tileY + dy) !== terrain) return false;
  }
  return true;
}

/** Is one of these terrains within `reach` tiles of a tile (diagonally too)? */
function isNear(map: GameMap, tileX: number, tileY: number, reach: number, terrains: ReadonlySet<Terrain>): boolean {
  for (let dy = -reach; dy <= reach; dy++) {
    for (let dx = -reach; dx <= reach; dx++) {
      const terrain = terrainAt(map, tileX + dx, tileY + dy);
      if (terrain && terrains.has(terrain)) return true;
    }
  }
  return false;
}

const MARSH_PLANTS: ReadonlySet<Terrain> = new Set<Terrain>(["darkGrass"]);

/** The decoration of a cell, if it has one. `free`: the circles to keep free that can reach this cell. */
function decorationAt(map: GameMap, cellX: number, cellY: number, free: readonly Circle[]): Decoration | null {
  const r = (n: number) => hash2(cellX, cellY, 900 + n);
  const place = (cell: number, random: number) => cell * DECORATION_CELL + CELL_MARGIN + Math.floor(random * (DECORATION_CELL - 2 * CELL_MARGIN));
  const x = place(cellX, r(1));
  const y = place(cellY, r(2));
  const tileX = Math.floor(x / TILE_SIZE);
  const tileY = Math.floor(y / TILE_SIZE);
  const terrain = terrainAt(map, tileX, tileY);
  const kind = terrain && KINDS[terrain];
  if (!kind) return null;

  const tree = BLOCKING_TERRAINS.has(terrain);
  const group = valueNoise(x, y, GROUP_SIZE, 950).v;
  const chance = !tree ? kind.chance * (0.4 + 1.2 * group) : group > 0.5 ? kind.chance : LONE_TREE_CHANCE;
  if (r(3) >= chance) return null;
  if (!surroundedBy(map, tileX, tileY, tree ? TREE_MARGIN_TILES : LOW_MARGIN_TILES, terrain)) return null;
  if (!tree && isNear(map, tileX, tileY, OVERHANG_TILES, OVERHANGING)) return null;
  if (free.some((c) => Math.hypot(c.x - x, c.y - y) < c.radius)) return null;

  const type = terrain === "shallowWater" && isNear(map, tileX, tileY, MARSH_TILES, MARSH_PLANTS) ? "lilyPads" : kind.types[Math.floor(r(4) * kind.types.length)];
  return { type, x, y, scale: tree ? 0.8 + r(5) * 0.5 : 0.85 + r(5) * 0.35, look: r(6), mirrored: r(7) < 0.5 };
}

/** The decorations whose middle is at most `reach` outside a part of the map, from top to bottom: the order to draw them in. */
export function decorationsNear(map: GameMap, x0: number, y0: number, width: number, height: number, reach: number): Decoration[] {
  const left = x0 - reach;
  const top = y0 - reach;
  const right = x0 + width + reach;
  const bottom = y0 + height + reach;
  const free = keptFree(map).filter((c) => {
    const far = c.radius + DECORATION_CELL;
    return c.x > left - far && c.x < right + far && c.y > top - far && c.y < bottom + far;
  });
  const decorations: Decoration[] = [];
  for (let cy = Math.floor(top / DECORATION_CELL); cy * DECORATION_CELL <= bottom; cy++) {
    for (let cx = Math.floor(left / DECORATION_CELL); cx * DECORATION_CELL <= right; cx++) {
      const d = decorationAt(map, cx, cy, free);
      if (d && d.x >= left && d.x <= right && d.y >= top && d.y <= bottom) decorations.push(d);
    }
  }
  return decorations.sort((a, b) => a.y - b.y || a.x - b.x);
}
