import { TILE_SIZE } from "@prymoris/shared";
import { hash2 } from "./grassTexture";
import { hexToRgb, setPixel, type TilePainter } from "./terrainChunks";

/**
 * Procedural stone ground: a pavement of irregular flat stones (a Voronoi pattern) with dark
 * joints between them. Each stone has its own shade and a bevelled edge, lit from the upper
 * left like the rest of the terrain. Everything is derived from the position. Stone is
 * walkable, so it is drawn flat and stays exactly within its tiles.
 */

/** The stones are built around one point per cell of this size (world units). */
export const STONE_CELL = 16;
/** Pixels closer than this to the border between two stones form the joint. */
export const JOINT_WIDTH = 1.4;
const JOINT_SHADE = 0.55;
/** The bevel at the edge of a stone is this wide (pixels) and this strong. */
const BEVEL_WIDTH = 4;
const BEVEL_LIGHT = 0.18;

/** The center point of the stone of a cell (world position, inside the cell). */
export function stoneCenter(cellX: number, cellY: number): { x: number; y: number } {
  return {
    x: cellX * STONE_CELL + 2 + hash2(cellX, cellY, 700) * (STONE_CELL - 4),
    y: cellY * STONE_CELL + 2 + hash2(cellX, cellY, 701) * (STONE_CELL - 4),
  };
}

export interface StonePixel {
  /** The cell of the stone this pixel belongs to. */
  cellX: number;
  cellY: number;
  /** Distance to the border with the nearest other stone (approximately). */
  edge: number;
  /** Direction from the stone's center to the pixel (not normalized). */
  dx: number;
  dy: number;
}

/**
 * Which stone a pixel at world (x, y) belongs to. `centers` holds the stone centers of the
 * cells cellX0 .. cellX0 + cols - 1 by cellY0 .., which must include the 3 x 3 cells around it.
 */
function stoneAt(x: number, y: number, centers: Float64Array, cellX0: number, cellY0: number, cols: number): StonePixel {
  const px = x + 0.5;
  const py = y + 0.5;
  const ccx = Math.floor(px / STONE_CELL) - cellX0;
  const ccy = Math.floor(py / STONE_CELL) - cellY0;
  let d1 = Infinity;
  let d2 = Infinity;
  let best = 0;
  for (let j = ccy - 1; j <= ccy + 1; j++) {
    for (let i = ccx - 1; i <= ccx + 1; i++) {
      const k = (j * cols + i) * 2;
      const d = (centers[k] - px) ** 2 + (centers[k + 1] - py) ** 2;
      if (d < d1) {
        d2 = d1;
        d1 = d;
        best = k;
      } else if (d < d2) d2 = d;
    }
  }
  const index = best / 2;
  return {
    cellX: cellX0 + (index % cols),
    cellY: cellY0 + Math.floor(index / cols),
    // Half the difference of the distances to the two nearest centers: about the distance to their border.
    edge: (Math.sqrt(d2) - Math.sqrt(d1)) / 2,
    dx: px - centers[best],
    dy: py - centers[best + 1],
  };
}

/** The stone ground pixel at world (x, y), for tests and other callers that need one pixel. */
export function stonePixel(x: number, y: number): StonePixel {
  const cellX0 = Math.floor((x + 0.5) / STONE_CELL) - 1;
  const cellY0 = Math.floor((y + 0.5) / STONE_CELL) - 1;
  return stoneAt(x, y, stoneCenters(cellX0, cellY0, 3, 3), cellX0, cellY0, 3);
}

function stoneCenters(cellX0: number, cellY0: number, cols: number, rows: number): Float64Array {
  const centers = new Float64Array(cols * rows * 2);
  for (let j = 0; j < rows; j++) {
    for (let i = 0; i < cols; i++) {
      const c = stoneCenter(cellX0 + i, cellY0 + j);
      centers[(j * cols + i) * 2] = c.x;
      centers[(j * cols + i) * 2 + 1] = c.y;
    }
  }
  return centers;
}

/** Brightness factor of a stone ground pixel at world (x, y). */
export function stoneShade(p: StonePixel, x: number, y: number): number {
  if (p.edge < JOINT_WIDTH / 2) return JOINT_SHADE;
  // Every stone its own shade, plus a fine grain.
  let f = 0.88 + hash2(p.cellX, p.cellY, 702) * 0.24;
  f *= 1 + (hash2(x, y, 703) - 0.5) * 0.08;
  // Bevel: near the edge the stone slopes down; the side facing the upper left catches light.
  if (p.edge < BEVEL_WIDTH) {
    const length = Math.hypot(p.dx, p.dy) || 1;
    const facing = -(p.dx + p.dy) / (length * Math.SQRT2); // 1 = facing the upper left
    f *= 1 + BEVEL_LIGHT * facing * (1 - p.edge / BEVEL_WIDTH);
  }
  return f;
}

/** Paints a stone tile as a pavement of flat stones. */
export function stonePainter(stoneColor: string): TilePainter {
  const [r, g, b] = hexToRgb(stoneColor);
  return (_map, tileX, tileY, chunk, px0, py0) => {
    // Stone centers of the cells around this tile, computed once per tile.
    const x0 = tileX * TILE_SIZE;
    const y0 = tileY * TILE_SIZE;
    const cellX0 = Math.floor(x0 / STONE_CELL) - 1;
    const cellY0 = Math.floor(y0 / STONE_CELL) - 1;
    const cols = Math.floor((x0 + TILE_SIZE) / STONE_CELL) + 2 - cellX0;
    const rows = Math.floor((y0 + TILE_SIZE) / STONE_CELL) + 2 - cellY0;
    const centers = stoneCenters(cellX0, cellY0, cols, rows);
    for (let ly = 0; ly < TILE_SIZE; ly++) {
      for (let lx = 0; lx < TILE_SIZE; lx++) {
        const x = x0 + lx;
        const y = y0 + ly;
        const f = stoneShade(stoneAt(x, y, centers, cellX0, cellY0, cols), x, y);
        setPixel(chunk, px0 + lx, py0 + ly, r * f, g * f, b * f);
      }
    }
  };
}
