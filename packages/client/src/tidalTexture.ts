import { TILE_SIZE, terrainAt, type GameMap } from "@prymoris/shared";
import { hash2 } from "./grassTexture";
import { valueNoise } from "./rockTexture";
import { hexToRgb, setPixel, type ChunkPixels, type Rgb, type TilePainter } from "./terrainChunks";
import { visualTerrainAt } from "./terrainShape";

/**
 * Procedural textures of the land that the tide floods. Everything is derived from the position.
 * - Mudflat: brown mud with a wet shine, holes of worms, and gullies that the water runs through.
 * - Salt marsh: low plants in grey-green and brown with a little sea lavender, and winding creeks with muddy banks.
 * Both are walkable, also their gullies and creeks, so they are drawn flat.
 */

export const MUD_COLOR = "#85745e";
export const MARSH_COLOR = "#727a50";
const CREEK_COLOR = hexToRgb("#5fa9a1");
const SHINE_COLOR = hexToRgb("#b3bdb9");
const HOLE_COLOR = hexToRgb("#5a4c3c");
const BANK_COLOR = hexToRgb("#75664f");

/** How far world (x, y) is from the middle of a creek: 0 in the middle. A wavy noise is zero along winding lines. */
export function creekDistance(x: number, y: number): number {
  return Math.abs(valueNoise(x + valueNoise(x, y, 28, 981).v * 21, y + valueNoise(x, y, 31, 982).v * 15, 70, 983).v);
}

/** Up to this distance (see creekDistance) there is water, and up to the second its bank. */
const GULLY = 0.05;
const GULLY_BANK = 0.09;
const CREEK = 0.055;
const CREEK_BANK = 0.12;
/** The chance of a hole of a worm per pixel. */
const HOLE_CHANCE = 0.002;

type PixelColor = (x: number, y: number, out: Rgb) => void;

/** Paints a tile pixel by pixel; the color is written into one array, that is used again. */
function pixelPainter(colorAt: PixelColor): TilePainter {
  const out: Rgb = [0, 0, 0];
  return (_map, tileX, tileY, chunk, px0, py0) => {
    for (let ly = 0; ly < TILE_SIZE; ly++) {
      for (let lx = 0; lx < TILE_SIZE; lx++) {
        colorAt(tileX * TILE_SIZE + lx, tileY * TILE_SIZE + ly, out);
        setPixel(chunk, px0 + lx, py0 + ly, out[0], out[1], out[2]);
      }
    }
  };
}

function shade(out: Rgb, color: Rgb, f: number): void {
  for (let i = 0; i < 3; i++) out[i] = color[i] * f;
}

export function mudflatPainter(): TilePainter {
  const mud = hexToRgb(MUD_COLOR);
  return pixelPainter((x, y, out) => {
    const creek = creekDistance(x, y);
    if (creek < GULLY) return shade(out, CREEK_COLOR, 1 + valueNoise(x, y, 9, 984).v * 0.06);
    if (hash2(x, y, 985) < HOLE_CHANCE) return shade(out, HOLE_COLOR, 1);
    const grain = (1 + valueNoise(x, y, 30, 986).v * 0.08) * (1 + (hash2(x, y, 987) - 0.5) * 0.05);
    shade(out, mud, grain * (creek < GULLY_BANK ? 0.8 : 1));
    // The wet shine lies in flat streaks.
    const wet = valueNoise(x, y * 2.2, 26, 988).v + valueNoise(x, y * 2.2, 9, 989).v * 0.35;
    const shine = Math.max(0, Math.min(0.5, (wet - 0.42) * 2.5));
    for (let i = 0; i < 3; i++) out[i] += (SHINE_COLOR[i] - out[i]) * shine;
  });
}

const MARSH_GROUND: readonly Rgb[] = ["#66774e", "#747a4a", "#7b6b52"].map(hexToRgb);

/** Which plants grow at world (x, y): 0 grass with sea lavender, 1 yellowish grass, 2 brown glasswort. */
function marshKind(x: number, y: number): 0 | 1 | 2 {
  const v = valueNoise(x, y, 46, 991).v;
  return v > 0.25 ? 2 : v < -0.3 ? 1 : 0;
}

export function saltMarshPainter(): TilePainter {
  return pixelPainter((x, y, out) => {
    const creek = creekDistance(x, y);
    const grain = 1 + (hash2(x, y, 992) - 0.5) * 0.12;
    if (creek < CREEK) return shade(out, CREEK_COLOR, 0.95 + valueNoise(x, y, 8, 993).v * 0.06);
    if (creek < CREEK_BANK) return shade(out, BANK_COLOR, grain);
    shade(out, MARSH_GROUND[marshKind(x, y)], (1 + valueNoise(x, y, 12, 994).v * 0.1) * grain);
  });
}

/** Marsh plants: at most one per cell of this size (world units). */
const PLANT_CELL = 6;
const PLANT_HEIGHT = 5;
const PLANT_REACH = PLANT_HEIGHT + 3;
const BLADE_COLORS: readonly Rgb[] = ["#6f8250", "#8a9558"].map(hexToRgb);
const GLASSWORT_COLOR = hexToRgb("#8c6250");
const LAVENDER_COLORS: readonly Rgb[] = ["#9488ab", "#837a9c"].map(hexToRgb);

/** The plant in a cell (its foot, and which kind of place it grows in), or null: none in the creeks and on their banks. */
export function marshPlantAt(map: GameMap, cellX: number, cellY: number): { x: number; y: number; kind: 0 | 1 | 2 } | null {
  const x = cellX * PLANT_CELL + Math.floor(hash2(cellX, cellY, 995) * PLANT_CELL);
  const y = cellY * PLANT_CELL + Math.floor(hash2(cellX, cellY, 996) * PLANT_CELL);
  if (terrainAt(map, Math.floor(x / TILE_SIZE), Math.floor(y / TILE_SIZE)) !== "saltMarsh" || creekDistance(x, y) < CREEK_BANK + 0.02) return null;
  return visualTerrainAt(map, x, y) === "saltMarsh" ? { x, y, kind: marshKind(x, y) } : null;
}

/** Draws the plants of the salt marsh in a chunk whose top-left corner is at world (originX, originY). They hang a little over its edge. */
export function drawMarshPlants(map: GameMap, chunk: ChunkPixels, originX: number, originY: number): void {
  const { width, height } = chunk;
  const put = (x: number, y: number, [r, g, b]: Rgb, f = 1) => {
    const lx = x - originX;
    const ly = y - originY;
    if (lx >= 0 && ly >= 0 && lx < width && ly < height) setPixel(chunk, lx, ly, r * f, g * f, b * f);
  };
  for (let cellY = Math.floor((originY - PLANT_REACH) / PLANT_CELL); cellY * PLANT_CELL < originY + height + PLANT_REACH; cellY++) {
    for (let cellX = Math.floor((originX - PLANT_REACH) / PLANT_CELL); cellX * PLANT_CELL < originX + width + PLANT_REACH; cellX++) {
      const plant = marshPlantAt(map, cellX, cellY);
      if (!plant) continue;
      const { x, y, kind } = plant;
      if (kind === 2) {
        for (let k = 0; k < 4; k++) put(x + (k % 2), y - (k >> 1), GLASSWORT_COLOR);
        continue;
      }
      for (let k = 0; k < PLANT_HEIGHT; k++) put(x, y - k, BLADE_COLORS[kind], 0.85 + k * 0.07);
      if (kind === 1 || valueNoise(x, y, 38, 997).v < 0.1) continue;
      const color = LAVENDER_COLORS[hash2(x, y, 998) > 0.5 ? 0 : 1];
      for (const [dx, dy] of [[0, 0], [1, 0], [-1, 0], [0, 1]]) put(x + dx, y - PLANT_HEIGHT + dy, color);
    }
  }
}
