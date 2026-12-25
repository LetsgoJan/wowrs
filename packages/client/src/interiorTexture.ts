import { TILE_SIZE, terrainAt, type GameMap } from "@prymoris/shared";
import { hexToRgb, setPixel, type Rgb, type TilePainter } from "./terrainChunks";

/**
 * The inside of a house (see Insides of houses in docs/DESIGN.md): wooden floorboards, walls of stone blocks, and the
 * door. A wall tile that has no floor next to it is black, like what lies beyond the map.
 */

const FLOOR = hexToRgb("#b08158");
const FLOOR_SEAM = hexToRgb("#5e3e22");
const WALL = hexToRgb("#5c5955");
const WALL_JOINT = hexToRgb("#33312e");
const DOOR = hexToRgb("#7a4a1e");
const DOOR_FRAME = hexToRgb("#3b2410");
const BLACK: Rgb = [0, 0, 0];

/** How tall a floorboard is, and how long (units); every row starts somewhere else. */
const BOARD_WIDTH = 5;
const BOARD_LENGTH = 30;
/** Stone blocks of the wall (units): every other row is shifted by half a block. */
const BLOCK = 5;

/** A little difference between boards and blocks, the same for everyone: from the position only. */
function variation(a: number, b: number): number {
  const n = Math.sin(a * 12.9898 + b * 78.233) * 43758.5453;
  return n - Math.floor(n);
}

function shaded(color: Rgb, factor: number): Rgb {
  return [Math.round(color[0] * factor), Math.round(color[1] * factor), Math.round(color[2] * factor)];
}

/** Is there floor (also under furniture) next to (or diagonally next to) this tile? */
export function besideFloor(map: GameMap, tileX: number, tileY: number): boolean {
  for (let dy = -1; dy <= 1; dy++) {
    for (let dx = -1; dx <= 1; dx++) {
      const t = terrainAt(map, tileX + dx, tileY + dy);
      if (t === "floorboards" || t === "furniture") return true;
    }
  }
  return false;
}

/** Floorboards running left-right, with thin dark seams between them and at their ends. */
export const floorboardsPainter: TilePainter = (_map, tileX, tileY, chunk, px0, py0) => {
  for (let y = 0; y < TILE_SIZE; y++) {
    for (let x = 0; x < TILE_SIZE; x++) {
      const wx = tileX * TILE_SIZE + x;
      const wy = tileY * TILE_SIZE + y;
      const row = Math.floor(wy / BOARD_WIDTH);
      const shift = Math.floor(variation(row, 1) * BOARD_LENGTH);
      const board = Math.floor((wx + shift) / BOARD_LENGTH);
      const seam = wy % BOARD_WIDTH === 0 || (wx + shift) % BOARD_LENGTH === 0;
      setPixel(chunk, px0 + x, py0 + y, ...(seam ? FLOOR_SEAM : shaded(FLOOR, 0.88 + variation(row, board) * 0.2)));
    }
  }
};

/** Stone blocks with dark joints; black where no floor is near. */
export const innerWallPainter: TilePainter = (map, tileX, tileY, chunk, px0, py0) => {
  const visible = besideFloor(map, tileX, tileY);
  for (let y = 0; y < TILE_SIZE; y++) {
    for (let x = 0; x < TILE_SIZE; x++) {
      if (!visible) {
        setPixel(chunk, px0 + x, py0 + y, ...BLACK);
        continue;
      }
      const wx = tileX * TILE_SIZE + x;
      const wy = tileY * TILE_SIZE + y;
      const row = Math.floor(wy / BLOCK);
      const shift = row % 2 === 0 ? 0 : BLOCK / 2;
      const joint = wy % BLOCK === 0 || Math.floor(wx + shift) % BLOCK === 0;
      const block = Math.floor((wx + shift) / BLOCK);
      setPixel(chunk, px0 + x, py0 + y, ...(joint ? WALL_JOINT : shaded(WALL, 0.85 + variation(row, block) * 0.3)));
    }
  }
};

/** The door seen from inside: wooden planks across the door, in a dark frame along its outer tiles. */
export const innerDoorPainter: TilePainter = (map, tileX, tileY, chunk, px0, py0) => {
  // Planks run across the door: along the wall the door tiles follow each other.
  const vertical = terrainAt(map, tileX, tileY - 1) === "innerDoor" || terrainAt(map, tileX, tileY + 1) === "innerDoor";
  const before = terrainAt(map, tileX + (vertical ? 0 : -1), tileY + (vertical ? -1 : 0)) !== "innerDoor";
  const after = terrainAt(map, tileX + (vertical ? 0 : 1), tileY + (vertical ? 1 : 0)) !== "innerDoor";
  for (let y = 0; y < TILE_SIZE; y++) {
    for (let x = 0; x < TILE_SIZE; x++) {
      const along = vertical ? y : x;
      const across = vertical ? x : y;
      const frame = (before && along < 2) || (after && along >= TILE_SIZE - 2) || across < 1 || across >= TILE_SIZE - 1;
      const seam = (vertical ? tileY * TILE_SIZE + y : tileX * TILE_SIZE + x) % 4 === 0;
      setPixel(chunk, px0 + x, py0 + y, ...(frame ? DOOR_FRAME : seam ? shaded(DOOR, 0.7) : DOOR));
    }
  }
};
