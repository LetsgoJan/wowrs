import { TILE_SIZE, terrainAt, tileCenter, type GameMap, type Terrain } from "@wowrs/shared";
import { hexToRgb, setPixel, type TilePainter } from "./terrainChunks";

/**
 * The starter town's tiles, seen from above: doors, the wooden wall as a row of posts, the pier
 * as planks, and ships as a hull with a deck. The mast and sail of every ship are drawn on top
 * by drawTownDetails. The roofs of the houses are in houseRoofs.ts.
 */

export const WALL_POST_COLOR = "#5d3a1a";
export const WALL_GAP_COLOR = "#2e1d0d";
export const PIER_COLOR = "#c19a6b";
export const SHIP_HULL_COLOR = "#6b4226";
export const SHIP_DECK_COLOR = "#9a6a3e";
const SEAM_SHADE = 0.7;
/** Width (pixels) of the hull along the edge of a ship. */
const HULL_WIDTH = 5;

function shade([r, g, b]: [number, number, number], f: number): [number, number, number] {
  return [r * f, g * f, b * f];
}

/** Is the neighbour (dx, dy) of a tile the same terrain? Outside the map counts as the same. */
function same(map: GameMap, tileX: number, tileY: number, dx: number, dy: number, terrain: Terrain): boolean {
  const t = terrainAt(map, tileX + dx, tileY + dy);
  return t === null || t === terrain;
}

export const DOOR_COLOR = "#7b3f00";
const DOOR_FRAME_COLOR = "#3b1f0a";
const DOOR_KNOB_COLOR = "#e0b84a";

/**
 * A door (a few tiles wide, closed): a dark frame around wooden planks, with a brass knob in the
 * middle of the door (on the middle tile, or where the two halves of a door of 2 tiles meet).
 */
export const doorPainter: TilePainter = (map, tileX, tileY, chunk, px0, py0) => {
  const wood = hexToRgb(DOOR_COLOR);
  const frame = hexToRgb(DOOR_FRAME_COLOR);
  const knob = hexToRgb(DOOR_KNOB_COLOR);
  const isDoor = (dx: number, dy: number) => terrainAt(map, tileX + dx, tileY + dy) === "door";
  // The door runs left-right when it continues to the left or right, otherwise up-down.
  const leftRight = isDoor(-1, 0) || isDoor(1, 0);
  const before = leftRight ? isDoor(-1, 0) : isDoor(0, -1); // more door before this tile
  const after = leftRight ? isDoor(1, 0) : isDoor(0, 1); // more door after this tile
  // Where the knob goes along this tile, if anywhere.
  // A door of 2 tiles has its knob where the halves meet; a longer one on its middle tile.
  const beyond = (n: number) => (leftRight ? isDoor(n, 0) : isDoor(0, n));
  const twoTiles = (after && !before && !beyond(2)) || (before && !after && !beyond(-2));
  const knobAlong = before && after ? TILE_SIZE / 2 : twoTiles ? (after ? TILE_SIZE : 0) : -99;
  for (let y = 0; y < TILE_SIZE; y++) {
    for (let x = 0; x < TILE_SIZE; x++) {
      const along = leftRight ? x : y;
      const across = leftRight ? y : x;
      const onFrame = (!before && along < 2) || (!after && along >= TILE_SIZE - 2) || across < 2 || across >= TILE_SIZE - 2;
      let color: [number, number, number] = onFrame ? frame : shade(wood, along % 3 === 0 ? 0.75 : 1);
      if (Math.hypot(along + 0.5 - knobAlong, across + 0.5 - TILE_SIZE / 2) < 1.6) color = knob;
      setPixel(chunk, px0 + x, py0 + y, ...color);
    }
  }
};

/** The wooden wall: round posts next to each other along the wall, dark gaps between them. */
export const woodenWallPainter: TilePainter = (map, tileX, tileY, chunk, px0, py0) => {
  const post = hexToRgb(WALL_POST_COLOR);
  const gap = hexToRgb(WALL_GAP_COLOR);
  const horizontal = same(map, tileX, tileY, -1, 0, "woodenWall") || same(map, tileX, tileY, 1, 0, "woodenWall");
  const vertical = same(map, tileX, tileY, 0, -1, "woodenWall") || same(map, tileX, tileY, 0, 1, "woodenWall");
  const half = TILE_SIZE / 2;
  const centers =
    horizontal && !vertical ? [[half / 2, half], [half * 1.5, half]]
    : vertical && !horizontal ? [[half, half / 2], [half, half * 1.5]]
    : [[half, half]];
  const radius = centers.length === 1 ? half - 0.5 : half / 2;
  for (let y = 0; y < TILE_SIZE; y++) {
    for (let x = 0; x < TILE_SIZE; x++) {
      let color = gap;
      for (const [cx, cy] of centers) {
        const dx = x + 0.5 - cx;
        const dy = y + 0.5 - cy;
        if (Math.hypot(dx, dy) <= radius) color = shade(post, 1 - 0.25 * ((dx + dy) / (2 * radius))); // lit from the upper left
      }
      setPixel(chunk, px0 + x, py0 + y, ...color);
    }
  }
};

/** The pier: light planks with thin dark seams across the length of the pier. */
export const pierPainter: TilePainter = (map, tileX, tileY, chunk, px0, py0) => {
  const base = hexToRgb(PIER_COLOR);
  // A pier running left-right has its seams vertical, and the other way around.
  const leftRight = terrainAt(map, tileX - 1, tileY) === "pier" || terrainAt(map, tileX + 1, tileY) === "pier";
  for (let y = 0; y < TILE_SIZE; y++) {
    for (let x = 0; x < TILE_SIZE; x++) {
      const along = leftRight ? tileX * TILE_SIZE + x : tileY * TILE_SIZE + y;
      setPixel(chunk, px0 + x, py0 + y, ...shade(base, along % 4 === 0 ? SEAM_SHADE : 1));
    }
  }
};

/** A ship: a darker wooden hull along its edge, a lighter deck with planks inside. */
export const shipPainter: TilePainter = (map, tileX, tileY, chunk, px0, py0) => {
  const hull = hexToRgb(SHIP_HULL_COLOR);
  const deck = hexToRgb(SHIP_DECK_COLOR);
  const l = !same(map, tileX, tileY, -1, 0, "ship");
  const r = !same(map, tileX, tileY, 1, 0, "ship");
  const t = !same(map, tileX, tileY, 0, -1, "ship");
  const b = !same(map, tileX, tileY, 0, 1, "ship");
  for (let y = 0; y < TILE_SIZE; y++) {
    for (let x = 0; x < TILE_SIZE; x++) {
      const onHull = (l && x < HULL_WIDTH) || (r && x >= TILE_SIZE - HULL_WIDTH) || (t && y < HULL_WIDTH) || (b && y >= TILE_SIZE - HULL_WIDTH);
      const color = onHull ? hull : shade(deck, (tileY * TILE_SIZE + y) % 3 === 0 ? 0.85 : 1);
      setPixel(chunk, px0 + x, py0 + y, ...color);
    }
  }
};

export interface TileGroup {
  /** Bounding box in tiles (inclusive). */
  x0: number;
  y0: number;
  x1: number;
  y1: number;
}

/** The groups of connected tiles (sideways, not diagonally) of one terrain: each house, each ship. */
export function terrainGroups(map: GameMap, terrain: Terrain): TileGroup[] {
  const seen = new Uint8Array(map.width * map.height);
  const groups: TileGroup[] = [];
  map.terrain.forEach((t, start) => {
    if (t !== terrain || seen[start]) return;
    const group = { x0: Infinity, y0: Infinity, x1: -Infinity, y1: -Infinity };
    const stack = [start];
    seen[start] = 1;
    while (stack.length > 0) {
      const i = stack.pop()!;
      const x = i % map.width;
      const y = Math.floor(i / map.width);
      group.x0 = Math.min(group.x0, x);
      group.y0 = Math.min(group.y0, y);
      group.x1 = Math.max(group.x1, x);
      group.y1 = Math.max(group.y1, y);
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nx = x + dx;
        const ny = y + dy;
        const j = ny * map.width + nx;
        if (nx >= 0 && ny >= 0 && nx < map.width && ny < map.height && !seen[j] && map.terrain[j] === terrain) {
          seen[j] = 1;
          stack.push(j);
        }
      }
    }
    groups.push(group);
  });
  return groups;
}

const shipCache = new WeakMap<GameMap, TileGroup[]>();

/** Draws the mast and sail of every ship, in world coordinates. */
export function drawTownDetails(ctx: CanvasRenderingContext2D, map: GameMap): void {
  let ships = shipCache.get(map);
  if (!ships) {
    ships = terrainGroups(map, "ship");
    shipCache.set(map, ships);
  }
  for (const s of ships) {
    const cx = (tileCenter(s.x0) + tileCenter(s.x1)) / 2;
    const cy = (tileCenter(s.y0) + tileCenter(s.y1)) / 2;
    const wide = s.x1 - s.x0 >= s.y1 - s.y0;
    // The sail: a white bar across the ship, seen from above, with the mast in its middle.
    const half = ((wide ? s.y1 - s.y0 : s.x1 - s.x0) + 1) * TILE_SIZE * 0.6;
    ctx.beginPath();
    ctx.ellipse(cx, cy, wide ? 3 : half, wide ? half : 3, 0, 0, Math.PI * 2);
    ctx.fillStyle = "#f4f1e8";
    ctx.fill();
    ctx.strokeStyle = "#8f8a7c";
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(cx, cy, 2.5, 0, Math.PI * 2);
    ctx.fillStyle = "#3b2410";
    ctx.fill();
  }
}
