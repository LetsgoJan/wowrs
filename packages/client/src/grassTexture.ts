import { TILE_SIZE, terrainAt, type GameMap, type Terrain } from "@wowrs/shared";
import { hexToRgb, setPixel, type ChunkPixels, type Rgb, type TilePainter } from "./terrainChunks";

/**
 * Procedural grass: color variation per pixel plus scattered tufts of grass.
 * Everything is derived from the position, so it always looks the same.
 * Tufts are only drawn on their own grass type, so terrain borders stay exact.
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

function scale([r, g, b]: Rgb, factor: number): Rgb {
  return [r * factor, g * factor, b * factor];
}

/**
 * Paints grass tiles with color variation (and the border lines) and everything else flat,
 * in `colors`. The tufts are drawn on top afterwards by drawGrassTufts.
 */
export function grassPainter(colors: Record<Terrain, string>): TilePainter {
  const base = Object.fromEntries(Object.entries(colors).map(([t, c]) => [t, hexToRgb(c)])) as Record<Terrain, Rgb>;
  const last = TILE_SIZE - 1;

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
    const left = onGrassBorder(map, terrain, tileX, tileY, 0, 1);
    const right = onGrassBorder(map, terrain, tileX, tileY, last, 1);
    const top = onGrassBorder(map, terrain, tileX, tileY, 1, 0);
    const bottom = onGrassBorder(map, terrain, tileX, tileY, 1, last);
    for (let ly = 0; ly < TILE_SIZE; ly++) {
      const y = tileY * TILE_SIZE + ly;
      for (let lx = 0; lx < TILE_SIZE; lx++) {
        const x = tileX * TILE_SIZE + lx;
        // Fine noise per pixel plus a softer variation in blocks of 4 x 4 pixels.
        const fine = (hash2(x, y, 1) - 0.5) * 2 * noise;
        const coarse = (hash2(x >> 2, y >> 2, 2) - 0.5) * noise;
        let factor = 1 + fine + coarse;
        if ((lx === 0 && left) || (lx === last && right) || (ly === 0 && top) || (ly === last && bottom)) {
          factor *= GRASS_BORDER_SHADE;
        }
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
 * (originX, originY). A tuft gets the grass type of the tile at its foot (no tuft on other
 * terrain) and is only drawn on tiles of that grass type, so it never crosses a border.
 * Pixels on a border line stay darkened.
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
      const terrain = terrainAt(map, Math.floor(shape.baseX / TILE_SIZE), Math.floor(shape.baseY / TILE_SIZE));
      if (!isGrass(terrain) || !hasTuft(cellX, cellY, GRASS_STYLES[terrain].tuftChance)) continue;

      for (const p of shape.pixels) {
        const lx = p.x - originX;
        const ly = p.y - originY;
        if (lx < 0 || ly < 0 || lx >= chunk.width || ly >= chunk.height) continue;
        const tileX = Math.floor(p.x / TILE_SIZE);
        const tileY = Math.floor(p.y / TILE_SIZE);
        if (terrainAt(map, tileX, tileY) !== terrain) continue;
        let color = shades[terrain][p.shade];
        if (onGrassBorder(map, terrain, tileX, tileY, p.x - tileX * TILE_SIZE, p.y - tileY * TILE_SIZE)) {
          color = scale(color, GRASS_BORDER_SHADE);
        }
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
 * Is this pixel (at localX, localY inside its tile) on the edge of the tile where it touches
 * a different grass type? NPCs cannot cross those borders, so they are drawn as a thin line.
 */
export function onGrassBorder(
  map: GameMap,
  terrain: GrassTerrain,
  tileX: number,
  tileY: number,
  localX: number,
  localY: number,
): boolean {
  const differs = (dx: number, dy: number) => {
    const other = terrainAt(map, tileX + dx, tileY + dy);
    return isGrass(other) && other !== terrain;
  };
  return (
    (localX === 0 && differs(-1, 0)) ||
    (localX === TILE_SIZE - 1 && differs(1, 0)) ||
    (localY === 0 && differs(0, -1)) ||
    (localY === TILE_SIZE - 1 && differs(0, 1))
  );
}
