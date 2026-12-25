import { TILE_SIZE, terrainAt, tileCenter, walledTiles, type GameMap, type Terrain } from "@prymoris/shared";
import { hexToRgb, setPixel, type TilePainter } from "./terrainChunks";

/**
 * The starter town's tiles, seen from above: the wooden wall as a row of posts, the gates as a threshold of planks, the
 * pier as planks, and ships as a hull with a deck. The mast and sail of every ship, and the open doors of every gate,
 * are drawn on top by drawTownDetails. The houses and their doors are in houseRoofs.ts.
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

export const GATE_COLOR = "#8a5a2b";
const GATE_DOOR_COLOR = "#6e4320";
const GATE_IRON_COLOR = "#3a3430";

/**
 * Does the opening of the gate with this tile run left-right (walls on its left and right: a street going north-south)?
 * Else it runs up-down.
 */
function gateRunsLeftRight(map: GameMap, tileX: number, tileY: number): boolean {
  // Walk left and right along the gate: a wall on either end means the towers stand left and right.
  for (const dx of [-1, 1]) {
    let x = tileX;
    while (terrainAt(map, x, tileY) === "gate") x += dx;
    if (terrainAt(map, x, tileY) === "woodenWall") return true;
  }
  return false;
}

/** A gate: a threshold of heavy planks laid across the opening, with dark seams between them. */
export const gatePainter: TilePainter = (map, tileX, tileY, chunk, px0, py0) => {
  const base = hexToRgb(GATE_COLOR);
  const leftRight = gateRunsLeftRight(map, tileX, tileY);
  for (let y = 0; y < TILE_SIZE; y++) {
    for (let x = 0; x < TILE_SIZE; x++) {
      // Planks lie across the opening: their seams run across it too, every 5 pixels along the street.
      const along = leftRight ? tileY * TILE_SIZE + y : tileX * TILE_SIZE + x;
      setPixel(chunk, px0 + x, py0 + y, ...shade(base, along % 5 === 0 ? SEAM_SHADE : 1 - 0.06 * (along % 2)));
    }
  }
};

/** A gate as it is drawn: its tiles, which way the opening runs, and on which side (-1 or 1 along the street) is outside. */
export interface GateLayout extends TileGroup {
  leftRight: boolean;
  outside: -1 | 1;
}

/** Every gate of a map (none on a map without a town). */
export function gateLayouts(map: GameMap): GateLayout[] {
  const walled = walledTiles(map);
  if (!walled) return [];
  return terrainGroups(map, "gate").map((g) => {
    const leftRight = gateRunsLeftRight(map, g.x0, g.y0);
    // The tile just past the gate on its "after" side (down or right): inside the town or not?
    const after = leftRight ? { x: Math.round((g.x0 + g.x1) / 2), y: g.y1 + 1 } : { x: g.x1 + 1, y: Math.round((g.y0 + g.y1) / 2) };
    const afterInside = walled[after.y * map.width + after.x] === 1;
    return { ...g, leftRight, outside: afterInside ? -1 : 1 };
  });
}

/**
 * The open doors of a gate: two heavy doors swung outward, flat against the towers on both sides of the opening, and a
 * faint glimmer across the opening (it keeps monsters and projectiles out; players walk through).
 */
function drawGate(ctx: CanvasRenderingContext2D, g: GateLayout, timeMs: number): void {
  const left = g.x0 * TILE_SIZE;
  const top = g.y0 * TILE_SIZE;
  const right = (g.x1 + 1) * TILE_SIZE;
  const bottom = (g.y1 + 1) * TILE_SIZE;
  const opening = g.leftRight ? right - left : bottom - top;
  const doorLength = opening / 2 - 2;
  const thick = 6;
  // The outer edge of the gate, where the doors hang.
  const edge = g.leftRight ? (g.outside === 1 ? bottom : top) : g.outside === 1 ? right : left;
  const doors = g.leftRight
    ? [
        { x: left, y: g.outside === 1 ? edge : edge - doorLength, w: thick, h: doorLength },
        { x: right - thick, y: g.outside === 1 ? edge : edge - doorLength, w: thick, h: doorLength },
      ]
    : [
        { x: g.outside === 1 ? edge : edge - doorLength, y: top, w: doorLength, h: thick },
        { x: g.outside === 1 ? edge : edge - doorLength, y: bottom - thick, w: doorLength, h: thick },
      ];
  for (const d of doors) {
    ctx.fillStyle = GATE_DOOR_COLOR;
    ctx.fillRect(d.x, d.y, d.w, d.h);
    ctx.strokeStyle = GATE_IRON_COLOR;
    ctx.lineWidth = 1;
    ctx.strokeRect(d.x + 0.5, d.y + 0.5, d.w - 1, d.h - 1);
    // Two iron bands across the door.
    ctx.fillStyle = GATE_IRON_COLOR;
    for (const f of [0.25, 0.75]) {
      if (g.leftRight) ctx.fillRect(d.x, d.y + d.h * f - 1, d.w, 2);
      else ctx.fillRect(d.x + d.w * f - 1, d.y, 2, d.h);
    }
  }
  // The glimmer: a thin line across the middle of the opening that slowly brightens and fades.
  const alpha = 0.45 + 0.2 * Math.sin(timeMs / 600);
  ctx.strokeStyle = `rgba(255, 228, 160, ${alpha.toFixed(3)})`;
  ctx.lineWidth = 3;
  ctx.beginPath();
  if (g.leftRight) {
    const y = (top + bottom) / 2;
    ctx.moveTo(left, y);
    ctx.lineTo(right, y);
  } else {
    const x = (left + right) / 2;
    ctx.moveTo(x, top);
    ctx.lineTo(x, bottom);
  }
  ctx.stroke();
}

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
const gateCache = new WeakMap<GameMap, GateLayout[]>();

/** Draws the mast and sail of every ship and the doors of every gate, in world coordinates. */
export function drawTownDetails(ctx: CanvasRenderingContext2D, map: GameMap, timeMs = performance.now()): void {
  let gates = gateCache.get(map);
  if (!gates) {
    gates = gateLayouts(map);
    gateCache.set(map, gates);
  }
  for (const g of gates) drawGate(ctx, g, timeMs);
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
