import { TILE_SIZE, terrainAt, type GameMap, type Terrain } from "@wowrs/shared";
import { hexToRgb, type PixelColorer, type Rgb } from "./terrainChunks";

/**
 * Procedural grass: color variation per pixel plus small grass blades per tile.
 * Everything is derived from the position, so it always looks the same.
 * Blades stay inside their own tile, so tile borders stay exact.
 */

export type GrassTerrain = "darkGrass" | "grass" | "lightGrass";

export interface GrassStyle {
  /** Lighter and darker shades used for the blades. */
  light: string;
  dark: string;
  /** Blades per tile. */
  blades: number;
  /** Maximum brightness variation per pixel (0.05 = +-5%). */
  noise: number;
}

export const GRASS_STYLES: Record<GrassTerrain, GrassStyle> = {
  darkGrass: { light: "#3d7337", dark: "#22461f", blades: 3, noise: 0.05 },
  grass: { light: "#61a34b", dark: "#3b712d", blades: 3, noise: 0.05 },
  lightGrass: { light: "#a3d16b", dark: "#79ab44", blades: 2, noise: 0.04 },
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

export interface BladePixel {
  /** Position inside the tile (0 .. TILE_SIZE - 1). */
  x: number;
  y: number;
  shade: "light" | "dark";
}

/**
 * The pixels of the blades in a tile. A blade grows up from a base point,
 * is 2 to 4 pixels long, and its tip can lean one pixel to the side.
 */
export function grassBlades(tileX: number, tileY: number, count: number): BladePixel[] {
  const pixels: BladePixel[] = [];
  for (let k = 0; k < count; k++) {
    const r = (n: number) => hash2(tileX, tileY, k * 8 + n);
    const baseX = 1 + Math.floor(r(1) * (TILE_SIZE - 2));
    const baseY = 4 + Math.floor(r(2) * (TILE_SIZE - 4));
    const length = 2 + Math.floor(r(3) * 3);
    const lean = Math.floor(r(4) * 3) - 1;
    const shade = r(5) < 2 / 3 ? "light" : "dark";
    for (let i = 0; i < length; i++) {
      const x = baseX + (i === length - 1 ? lean : 0);
      const y = baseY - i;
      if (x >= 0 && x < TILE_SIZE && y >= 0 && y < TILE_SIZE) pixels.push({ x, y, shade });
    }
  }
  return pixels;
}

function scale([r, g, b]: Rgb, factor: number): Rgb {
  return [r * factor, g * factor, b * factor];
}

/**
 * Colors grass pixels with texture and everything else flat, in `colors`.
 * Blades of a tile are computed once per tile and reused for its pixels.
 */
export function grassColorer(colors: Record<Terrain, string>): PixelColorer {
  const base = Object.fromEntries(Object.entries(colors).map(([t, c]) => [t, hexToRgb(c)])) as Record<Terrain, Rgb>;
  const shades = Object.fromEntries(
    Object.entries(GRASS_STYLES).map(([t, s]) => [t, { light: hexToRgb(s.light), dark: hexToRgb(s.dark) }]),
  ) as Record<GrassTerrain, { light: Rgb; dark: Rgb }>;

  let bladeTile = "";
  let bladeShades = new Map<number, "light" | "dark">();

  return (map, x, y, tileX, tileY) => {
    const terrain = terrainAt(map, tileX, tileY) ?? "ground";
    if (!isGrass(terrain)) return base[terrain];
    const style = GRASS_STYLES[terrain];

    const key = `${tileX},${tileY}`;
    if (key !== bladeTile) {
      bladeTile = key;
      bladeShades = new Map(grassBlades(tileX, tileY, style.blades).map((p) => [p.y * TILE_SIZE + p.x, p.shade]));
    }
    const localX = x - tileX * TILE_SIZE;
    const localY = y - tileY * TILE_SIZE;
    const shade = bladeShades.get(localY * TILE_SIZE + localX);
    let color: Rgb;
    if (shade) {
      color = shades[terrain][shade];
    } else {
      // Fine noise per pixel plus a softer variation in blocks of 4 x 4 pixels.
      const fine = (hash2(x, y, 1) - 0.5) * 2 * style.noise;
      const coarse = (hash2(Math.floor(x / 4), Math.floor(y / 4), 2) - 0.5) * style.noise;
      color = scale(base[terrain], 1 + fine + coarse);
    }
    return onGrassBorder(map, terrain, tileX, tileY, localX, localY) ? scale(color, GRASS_BORDER_SHADE) : color;
  };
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
