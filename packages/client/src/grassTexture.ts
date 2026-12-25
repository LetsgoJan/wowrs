import { TILE_SIZE, terrainAt, type GameMap, type Terrain } from "@prymoris/shared";
import { hexToRgb, setPixel, type ChunkPixels, type Rgb, type TilePainter } from "./terrainChunks";
import { visualTerrainAt } from "./terrainShape";

/**
 * Procedural grass: color variation per pixel plus scattered tufts of grass.
 * Everything is derived from the position, so it always looks the same.
 * Tufts are only drawn on their own grass type, so terrain borders stay exact. Borders follow
 * the drawn shape of the terrain (see terrainShape), not the square tiles.
 */

export type GrassTerrain = "darkGrass" | "grass" | "lightGrass";

export interface GrassStyle {
  /** Lighter and darker shades used for the blades. */
  light: string;
  dark: string;
  /** Chance (0..1) that a cell of TUFT_CELL x TUFT_CELL has a tuft of blades. */
  tuftChance: number;
  /** Maximum brightness variation per pixel (0.05 = +-5%). */
  noise: number;
}

export const GRASS_STYLES: Record<GrassTerrain, GrassStyle> = {
  darkGrass: { light: "#3d7337", dark: "#22461f", tuftChance: 0.25, noise: 0.05 },
  grass: { light: "#61a34b", dark: "#3b712d", tuftChance: 0.25, noise: 0.05 },
  lightGrass: { light: "#a3d16b", dark: "#79ab44", tuftChance: 0.2, noise: 0.04 },
};

export function isGrass(terrain: Terrain | null): terrain is GrassTerrain {
  return terrain === "darkGrass" || terrain === "grass" || terrain === "lightGrass";
}

/** Deterministic pseudo-random number in [0, 1) for integer coordinates and a seed. */
export function hash2(x: number, y: number, seed = 0): number {
  let h = (Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263) + Math.imul(seed | 0, 1442695041)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}

/** Tufts are placed on a grid of square cells of this size (world units); at most one per cell. */
export const TUFT_CELL = 5 * TILE_SIZE;

export interface BladePixel {
  /** World position. */
  x: number;
  y: number;
  shade: "light" | "dark";
}

export interface Tuft {
  /** World position of the foot of the tuft. */
  baseX: number;
  baseY: number;
  pixels: BladePixel[];
}

/**
 * Adds one blade: it grows `length` pixels up from (x0, y0), its center drifting `bend`
 * pixels sideways at the tip (more towards the top), 3 pixels wide at the foot and 1 at the tip.
 */
function addBlade(
  pixels: Map<number, BladePixel>,
  x0: number,
  y0: number,
  length: number,
  bend: number,
  shade: BladePixel["shade"],
): void {
  for (let i = 0; i < length; i++) {
    const t = i / (length - 1);
    const center = x0 + Math.round(bend * t * t);
    const width = t < 0.4 ? 3 : t < 0.75 ? 2 : 1;
    const left = center - Math.floor((width - 1) / 2);
    for (let w = 0; w < width; w++) {
      const x = left + w;
      const y = y0 - i;
      pixels.set(y * 65536 + x, { x, y, shade });
    }
  }
}

/** Does this cell have a tuft, with chance `tuftChance`? The shape of a tuft does not depend on the chance. */
export function hasTuft(cellX: number, cellY: number, tuftChance: number): boolean {
  return hash2(cellX, cellY, 100) < tuftChance;
}

/**
 * The grass tuft of a cell, if it has one (chance `tuftChance`): a main blade of 25 to 35
 * pixels and two shorter side blades curving outwards. The foot lies in the lower part of
 * the cell; the blades can reach into neighbouring cells.
 */
export function grassTuft(cellX: number, cellY: number, tuftChance: number): Tuft | null {
  if (!hasTuft(cellX, cellY, tuftChance)) return null;
  const r = (n: number) => hash2(cellX, cellY, 100 + n);
  const baseX = cellX * TUFT_CELL + 12 + Math.floor(r(1) * (TUFT_CELL - 24));
  const baseY = cellY * TUFT_CELL + 35 + Math.floor(r(2) * (TUFT_CELL - 36));
  const lean = r(3) < 0.5 ? -1 : 1;
  const mainShade = r(4) < 2 / 3 ? "light" : "dark";
  const otherShade = mainShade === "light" ? "dark" : "light";

  const pixels = new Map<number, BladePixel>();
  // Side blades first, so the main blade is drawn on top of them.
  addBlade(pixels, baseX - lean * 3, baseY, 15 + Math.floor(r(5) * 8), -lean * (8 + Math.floor(r(6) * 5)), otherShade);
  addBlade(pixels, baseX + lean * 3, baseY, 12 + Math.floor(r(7) * 7), lean * (9 + Math.floor(r(8) * 5)), mainShade);
  addBlade(pixels, baseX, baseY, 25 + Math.floor(r(9) * 11), lean * (3 + Math.floor(r(10) * 5)), mainShade);
  return { baseX, baseY, pixels: [...pixels.values()] };
}

/**
 * Paints grass tiles with color variation and everything else flat, in `colors`. The tufts
 * are drawn on top afterwards by drawGrassTufts, the border lines by drawGrassBorders.
 */
export function grassPainter(colors: Record<Terrain, string>): TilePainter {
  const base = Object.fromEntries(Object.entries(colors).map(([t, c]) => [t, hexToRgb(c)])) as Record<Terrain, Rgb>;

  return (map, tileX, tileY, chunk, px0, py0) => {
    const terrain = terrainAt(map, tileX, tileY) ?? "ground";
    const [r, g, b] = base[terrain];
    if (!isGrass(terrain)) {
      for (let ly = 0; ly < TILE_SIZE; ly++) {
        for (let lx = 0; lx < TILE_SIZE; lx++) setPixel(chunk, px0 + lx, py0 + ly, r, g, b);
      }
      return;
    }
    const noise = GRASS_STYLES[terrain].noise;
    for (let ly = 0; ly < TILE_SIZE; ly++) {
      const y = tileY * TILE_SIZE + ly;
      for (let lx = 0; lx < TILE_SIZE; lx++) {
        const x = tileX * TILE_SIZE + lx;
        // Fine noise per pixel plus a softer variation in blocks of 4 x 4 pixels.
        const fine = (hash2(x, y, 1) - 0.5) * 2 * noise;
        const coarse = (hash2(x >> 2, y >> 2, 2) - 0.5) * noise;
        const factor = 1 + fine + coarse;
        setPixel(chunk, px0 + lx, py0 + ly, r * factor, g * factor, b * factor);
      }
    }
  };
}

/** How far a tuft reaches from its foot: sideways and upwards (in pixels). */
const TUFT_REACH_X = 20;
const TUFT_REACH_UP = 35;

/**
 * Draws the grass tufts into the pixels of a chunk whose top-left corner is at world
 * (originX, originY). A tuft gets the grass type drawn at its foot (no tuft on other terrain)
 * and is only drawn on pixels of that grass type, so it never crosses a border. Draw the
 * border lines afterwards (drawGrassBorders), so they stay visible over the tufts.
 */
export function drawGrassTufts(map: GameMap, chunk: ChunkPixels, originX: number, originY: number): void {
  const shades = Object.fromEntries(
    Object.entries(GRASS_STYLES).map(([t, s]) => [t, { light: hexToRgb(s.light), dark: hexToRgb(s.dark) }]),
  ) as Record<GrassTerrain, { light: Rgb; dark: Rgb }>;
  const cellX0 = Math.floor((originX - TUFT_REACH_X) / TUFT_CELL);
  const cellX1 = Math.floor((originX + chunk.width + TUFT_REACH_X) / TUFT_CELL);
  const cellY0 = Math.floor(originY / TUFT_CELL);
  const cellY1 = Math.floor((originY + chunk.height + TUFT_REACH_UP) / TUFT_CELL);

  for (let cellY = cellY0; cellY <= cellY1; cellY++) {
    for (let cellX = cellX0; cellX <= cellX1; cellX++) {
      const shape = grassTuft(cellX, cellY, 1);
      if (!shape) continue;
      const terrain = visualTerrainAt(map, shape.baseX, shape.baseY);
      if (!isGrass(terrain) || !hasTuft(cellX, cellY, GRASS_STYLES[terrain].tuftChance)) continue;

      for (const p of shape.pixels) {
        const lx = p.x - originX;
        const ly = p.y - originY;
        if (lx < 0 || ly < 0 || lx >= chunk.width || ly >= chunk.height) continue;
        if (visualTerrainAt(map, p.x, p.y) !== terrain) continue;
        const color = shades[terrain][p.shade];
        const i = (ly * chunk.width + lx) * 4;
        chunk.pixels[i] = color[0];
        chunk.pixels[i + 1] = color[1];
        chunk.pixels[i + 2] = color[2];
      }
    }
  }
}

/** Pixels along a border between two grass types are darkened by this factor. */
export const GRASS_BORDER_SHADE = 0.8;

/**
 * Is world pixel (x, y) on a border between two grass types: grass of one type with a pixel of
 * another grass type to its left, right, top or bottom, in the drawn shape of the terrain? NPCs
 * cannot cross those borders, so they are drawn as a thin line (on both sides of the edge).
 */
export function onGrassBorder(map: GameMap, x: number, y: number): boolean {
  const terrain = visualTerrainAt(map, x, y);
  if (!isGrass(terrain)) return false;
  const differs = (dx: number, dy: number) => {
    const other = visualTerrainAt(map, x + dx, y + dy);
    return isGrass(other) && other !== terrain;
  };
  return differs(-1, 0) || differs(1, 0) || differs(0, -1) || differs(0, 1);
}

/**
 * Darkens the border lines between grass types (see onGrassBorder) by GRASS_BORDER_SHADE, in a
 * chunk whose top-left corner is at world (originX, originY).
 */
export function drawGrassBorders(map: GameMap, chunk: ChunkPixels, originX: number, originY: number): void {
  const { width, height, pixels } = chunk;
  for (let ty = Math.floor(originY / TILE_SIZE); ty * TILE_SIZE < originY + height; ty++) {
    for (let tx = Math.floor(originX / TILE_SIZE); tx * TILE_SIZE < originX + width; tx++) {
      // Only a tile with another grass type around it can have border pixels.
      const own = terrainAt(map, tx, ty);
      let other = false;
      for (let dy = -1; dy <= 1 && !other; dy++) {
        for (let dx = -1; dx <= 1 && !other; dx++) {
          const t = terrainAt(map, tx + dx, ty + dy);
          other = isGrass(t) && t !== own;
        }
      }
      if (!other) continue;
      for (let y = Math.max(ty * TILE_SIZE, originY); y < Math.min((ty + 1) * TILE_SIZE, originY + height); y++) {
        for (let x = Math.max(tx * TILE_SIZE, originX); x < Math.min((tx + 1) * TILE_SIZE, originX + width); x++) {
          if (!onGrassBorder(map, x, y)) continue;
          const k = ((y - originY) * width + x - originX) * 4;
          pixels[k] *= GRASS_BORDER_SHADE;
          pixels[k + 1] *= GRASS_BORDER_SHADE;
          pixels[k + 2] *= GRASS_BORDER_SHADE;
        }
      }
    }
  }
}
