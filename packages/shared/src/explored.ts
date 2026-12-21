import { TILE_SIZE } from "./constants";

/**
 * What a player has explored of Frelyord (see World map in docs/DESIGN.md): the land is cut into cells of
 * EXPLORE_CELL x EXPLORE_CELL tiles, and every cell within EXPLORE_RADIUS of the player is explored, for good.
 * The server keeps it per character; the map in the menu only shows the explored cells.
 */

/** Tiles per side of a cell. */
export const EXPLORE_CELL = 10;
/** Every cell whose middle is within this many tiles of the middle of the player is explored. */
export const EXPLORE_RADIUS = 50;

/** The explored cells of a map of `columns` x `rows` cells, one bit per cell, row by row. */
export interface Explored {
  columns: number;
  rows: number;
  bits: Uint8Array;
}

/** Nothing explored yet, on a map of this size (in tiles). */
export function emptyExplored(mapWidth: number, mapHeight: number): Explored {
  const columns = Math.ceil(mapWidth / EXPLORE_CELL);
  const rows = Math.ceil(mapHeight / EXPLORE_CELL);
  return { columns, rows, bits: new Uint8Array(Math.ceil((columns * rows) / 8)) };
}

/** Is this cell explored? Outside the map: no. */
export function isExplored(explored: Explored, column: number, row: number): boolean {
  if (column < 0 || row < 0 || column >= explored.columns || row >= explored.rows) return false;
  const i = row * explored.columns + column;
  return (explored.bits[i >> 3] & (1 << (i & 7))) !== 0;
}

/** Explores every cell around a player at (x, y) (units). Returns whether a cell was explored that was not yet. */
export function explore(explored: Explored, x: number, y: number): boolean {
  const tileX = x / TILE_SIZE;
  const tileY = y / TILE_SIZE;
  const reach = Math.ceil(EXPLORE_RADIUS / EXPLORE_CELL);
  const middleColumn = Math.floor(tileX / EXPLORE_CELL);
  const middleRow = Math.floor(tileY / EXPLORE_CELL);
  let changed = false;
  for (let row = Math.max(0, middleRow - reach); row <= Math.min(explored.rows - 1, middleRow + reach); row++) {
    for (let column = Math.max(0, middleColumn - reach); column <= Math.min(explored.columns - 1, middleColumn + reach); column++) {
      const dx = (column + 0.5) * EXPLORE_CELL - tileX;
      const dy = (row + 0.5) * EXPLORE_CELL - tileY;
      if (dx * dx + dy * dy > EXPLORE_RADIUS * EXPLORE_RADIUS) continue;
      const i = row * explored.columns + column;
      const bit = 1 << (i & 7);
      if (explored.bits[i >> 3] & bit) continue;
      explored.bits[i >> 3] |= bit;
      changed = true;
    }
  }
  return changed;
}

/** The explored cells as text, to save and to send: the bits in hexadecimal. */
export function exploredToText(explored: Explored): string {
  let text = "";
  for (const byte of explored.bits) text += byte.toString(16).padStart(2, "0");
  return text;
}

/**
 * The explored cells of a map of this size (in tiles) from text made by exploredToText. Nothing explored when the text
 * is not valid or is for another size of map.
 */
export function exploredFromText(text: unknown, mapWidth: number, mapHeight: number): Explored {
  const explored = emptyExplored(mapWidth, mapHeight);
  if (typeof text !== "string" || text.length !== explored.bits.length * 2 || !/^[0-9a-f]*$/.test(text)) return explored;
  for (let i = 0; i < explored.bits.length; i++) explored.bits[i] = parseInt(text.slice(2 * i, 2 * i + 2), 16);
  return explored;
}
