import { BALL_RADIUS, TILE_SIZE } from "./constants";

/**
 * The world map is a grid of tiles. It is drawn as an image (docs/map.png, one pixel
 * per tile) and converted to tile codes by scripts/generateMap.ts.
 */

export const TERRAINS = ["water", "ground", "stone", "rock", "darkGrass", "lightGrass", "grass", "forest"] as const;
export type Terrain = (typeof TERRAINS)[number];

/** Special points on the map. A marker tile looks like (and is) the terrain around it. */
export const MARKERS = ["natureAltar", "goblinSpawn", "frogSpawn", "entSpawn", "playerSpawn"] as const;
export type Marker = (typeof MARKERS)[number];

export type MapItem = Terrain | Marker;

/** Balls cannot move through these terrains. */
export const BLOCKING_TERRAINS: ReadonlySet<Terrain> = new Set<Terrain>(["water", "rock", "forest"]);

/** Legend of the map image: pixel color -> item, and the one-character code used in the map data. */
export const MAP_LEGEND: readonly { item: MapItem; color: string; code: string }[] = [
  { item: "water", color: "#0072ff", code: "w" },
  { item: "ground", color: "#745e24", code: "g" },
  { item: "stone", color: "#484746", code: "s" },
  { item: "rock", color: "#000000", code: "r" },
  { item: "darkGrass", color: "#093916", code: "d" },
  { item: "lightGrass", color: "#14e70f", code: "l" },
  { item: "grass", color: "#21a81e", code: "a" },
  { item: "forest", color: "#4e4a07", code: "f" },
  { item: "natureAltar", color: "#d900ff", code: "A" },
  { item: "goblinSpawn", color: "#564714", code: "B" },
  { item: "frogSpawn", color: "#bff4b3", code: "F" },
  { item: "entSpawn", color: "#acd4a2", code: "E" },
  { item: "playerSpawn", color: "#e879d6", code: "P" },
];

/** Colors to draw the terrain with (the colors of the legend). */
export const TERRAIN_COLORS = Object.fromEntries(
  TERRAINS.map((t) => [t, MAP_LEGEND.find((l) => l.item === t)!.color]),
) as Record<Terrain, string>;

const ITEM_BY_CODE = new Map(MAP_LEGEND.map((l) => [l.code, l.item]));

function isTerrain(item: MapItem): item is Terrain {
  return (TERRAINS as readonly string[]).includes(item);
}

export interface MapMarker {
  type: Marker;
  tileX: number;
  tileY: number;
}

export interface GameMap {
  /** Size in tiles. */
  width: number;
  height: number;
  /** Terrain per tile, row by row. */
  terrain: Terrain[];
  markers: MapMarker[];
}

/** Run-length encoding of tile codes: every code is followed by its count (omitted when 1). */
export function encodeRle(codes: string): string {
  let out = "";
  for (let i = 0; i < codes.length; ) {
    let j = i;
    while (j < codes.length && codes[j] === codes[i]) j++;
    out += codes[i] + (j - i > 1 ? String(j - i) : "");
    i = j;
  }
  return out;
}

export function decodeRle(rle: string): string {
  let out = "";
  for (const [, code, count] of rle.matchAll(/(\D)(\d*)/g)) out += code.repeat(count ? Number(count) : 1);
  return out;
}

/**
 * Builds a map from one code per tile (row by row). A marker tile gets the most
 * common terrain among its 8 neighbours (ties: the first in TERRAINS; none: ground).
 * There must be exactly one player spawn.
 */
export function parseMap(width: number, height: number, codes: string): GameMap {
  if (codes.length !== width * height) {
    throw new Error(`map data has ${codes.length} tiles, expected ${width} x ${height}`);
  }
  const items = [...codes].map((code, i) => {
    const item = ITEM_BY_CODE.get(code);
    if (!item) throw new Error(`unknown map code "${code}" at tile (${i % width}, ${Math.floor(i / width)})`);
    return item;
  });

  const markers: MapMarker[] = [];
  const terrain = items.map((item, i) => {
    if (isTerrain(item)) return item;
    const tileX = i % width;
    const tileY = Math.floor(i / width);
    markers.push({ type: item, tileX, tileY });
    return surroundingTerrain(items, width, height, tileX, tileY);
  });

  const playerSpawns = markers.filter((m) => m.type === "playerSpawn").length;
  if (playerSpawns !== 1) throw new Error(`the map needs exactly one player spawn, found ${playerSpawns}`);
  return { width, height, terrain, markers };
}

function surroundingTerrain(items: MapItem[], width: number, height: number, tileX: number, tileY: number): Terrain {
  const counts = new Map<Terrain, number>();
  for (let dy = -1; dy <= 1; dy++) {
    for (let dx = -1; dx <= 1; dx++) {
      const x = tileX + dx;
      const y = tileY + dy;
      if ((dx === 0 && dy === 0) || x < 0 || y < 0 || x >= width || y >= height) continue;
      const item = items[y * width + x];
      if (isTerrain(item)) counts.set(item, (counts.get(item) ?? 0) + 1);
    }
  }
  let best: Terrain = "ground";
  let bestCount = 0;
  for (const t of TERRAINS) {
    const count = counts.get(t) ?? 0;
    if (count > bestCount) {
      best = t;
      bestCount = count;
    }
  }
  return best;
}

/** Terrain of a tile, or null outside the map. */
export function terrainAt(map: GameMap, tileX: number, tileY: number): Terrain | null {
  if (tileX < 0 || tileY < 0 || tileX >= map.width || tileY >= map.height) return null;
  return map.terrain[tileY * map.width + tileX];
}

/** Can balls not move through this tile? Outside the map is not blocked (the world edge stops balls). */
export function isBlocked(map: GameMap, tileX: number, tileY: number): boolean {
  const t = terrainAt(map, tileX, tileY);
  return t !== null && BLOCKING_TERRAINS.has(t);
}

/** World coordinate of the center of a tile (works for x and y). */
export function tileCenter(tile: number): number {
  return (tile + 0.5) * TILE_SIZE;
}

/** Size of the world in units. */
export function worldSize(map: GameMap): { width: number; height: number } {
  return { width: map.width * TILE_SIZE, height: map.height * TILE_SIZE };
}

/** Where players appear: the center of the player spawn tile. */
export function playerSpawnPoint(map: GameMap): { x: number; y: number } {
  const spawn = map.markers.find((m) => m.type === "playerSpawn")!;
  return { x: tileCenter(spawn.tileX), y: tileCenter(spawn.tileY) };
}

/**
 * How far a ball at (x, y) can move along an axis before it touches a blocking tile,
 * at most `maxDistance`. Exactly one of dirX, dirY is 1 or -1, the other is 0.
 * Tiles the ball already overlaps behind its center are ignored, so it can always move away.
 */
export function distanceUntilTerrain(
  map: GameMap,
  x: number,
  y: number,
  dirX: number,
  dirY: number,
  maxDistance: number,
): number {
  const horizontal = dirX !== 0;
  const sign = horizontal ? Math.sign(dirX) : Math.sign(dirY);
  const along = horizontal ? x : y;
  const across = horizontal ? y : x;
  const firstAlong = Math.floor(along / TILE_SIZE);
  const lastAlong = Math.floor((along + sign * (BALL_RADIUS + maxDistance)) / TILE_SIZE);

  let best = maxDistance;
  const minAcross = Math.floor((across - BALL_RADIUS) / TILE_SIZE);
  const maxAcross = Math.floor((across + BALL_RADIUS) / TILE_SIZE);
  for (let b = minAcross; b <= maxAcross; b++) {
    // Distance from the center to this row (or column) of tiles, across the movement.
    const low = b * TILE_SIZE;
    const offset = across < low ? low - across : across > low + TILE_SIZE ? across - low - TILE_SIZE : 0;
    if (offset >= BALL_RADIUS) continue;
    const reach = Math.sqrt(BALL_RADIUS * BALL_RADIUS - offset * offset);
    for (let a = firstAlong; sign > 0 ? a <= lastAlong : a >= lastAlong; a += sign) {
      if (!(horizontal ? isBlocked(map, a, b) : isBlocked(map, b, a))) continue;
      const nearEdge = sign > 0 ? a * TILE_SIZE : (a + 1) * TILE_SIZE;
      const ahead = sign * (nearEdge - along);
      if (ahead < 0) continue; // behind the center
      best = Math.min(best, Math.max(0, ahead - reach));
      break; // the nearest blocking tile in this row decides
    }
  }
  return best;
}
