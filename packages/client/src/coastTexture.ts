import { TILE_SIZE, terrainAt, type GameMap } from "@prymoris/shared";
import { waterNearby, wetness } from "./beachTexture";
import { hash2 } from "./grassTexture";
import { valueNoise } from "./rockTexture";
import { hexToRgb, setPixel, type ChunkPixels, type Rgb, type TilePainter } from "./terrainChunks";
import { visualTerrainAt } from "./terrainShape";

/**
 * Procedural textures of the coast behind and beside the sand. Everything is derived from the position.
 * - Dunes: soft hills of sand, lit from the upper left, with marram grass in patches.
 * - Shingle: a beach of round pebbles in greys and browns, darker (wet) close to the water.
 * Both are walkable, so they are drawn flat.
 */

export const DUNE_COLOR = "#dcc88f";
export const SHINGLE_COLOR = "#9a948b";

/** How much the light changes with the slope of the dunes, and how much lighter or darker it gets at most. */
const DUNE_LIGHT = 1.6;
const DUNE_SHADE = 0.16;

/** Brightness factor of a dune pixel at world (x, y): the light on the hills, and a fine grain. */
export function duneShade(x: number, y: number): number {
  const hill = valueNoise(x, y, 48, 921);
  const ridge = valueNoise(x, y, 20, 922);
  // Lit where the sand rises towards the lower right (the slope faces the light).
  const slope = hill.dx + hill.dy + (ridge.dx + ridge.dy) * 0.35;
  const light = Math.max(-DUNE_SHADE, Math.min(DUNE_SHADE, slope * DUNE_LIGHT));
  return 1 + light + (hash2(x, y, 923) - 0.5) * 0.07;
}

/** Paints a dune tile: sand in soft hills. The grass on it is drawn by drawDuneGrass. */
export function dunePainter(duneColor = DUNE_COLOR): TilePainter {
  const [r, g, b] = hexToRgb(duneColor);
  return (_map, tileX, tileY, chunk, px0, py0) => {
    for (let ly = 0; ly < TILE_SIZE; ly++) {
      for (let lx = 0; lx < TILE_SIZE; lx++) {
        const f = duneShade(tileX * TILE_SIZE + lx, tileY * TILE_SIZE + ly);
        setPixel(chunk, px0 + lx, py0 + ly, r * f, g * f, b * f);
      }
    }
  };
}

/** Marram grass: at most one tuft per cell of this size (world units), of a few thin blades. */
const TUFT_CELL = 5;
const BLADES = 4;
const BLADE_LENGTH = 8;
/** How far a tuft reaches from its foot. */
const TUFT_REACH = BLADE_LENGTH + 4;
const MARRAM_COLORS: readonly Rgb[] = [hexToRgb("#8f9c5a"), hexToRgb("#6f8250")];

/** The foot (world position) of the tuft of marram grass in a cell, or null: it grows in patches. */
export function marramAt(map: GameMap, cellX: number, cellY: number): { x: number; y: number } | null {
  const x = cellX * TUFT_CELL + Math.floor(hash2(cellX, cellY, 924) * TUFT_CELL);
  const y = cellY * TUFT_CELL + Math.floor(hash2(cellX, cellY, 925) * TUFT_CELL);
  if (terrainAt(map, Math.floor(x / TILE_SIZE), Math.floor(y / TILE_SIZE)) !== "dune") return null;
  if (valueNoise(x, y, 40, 926).v + (hash2(cellX, cellY, 927) - 0.5) * 0.8 < 0.02) return null;
  return visualTerrainAt(map, x, y) === "dune" ? { x, y } : null;
}

/** Draws the marram grass on the dunes of a chunk whose top-left corner is at world (originX, originY); only on dunes. */
export function drawDuneGrass(map: GameMap, chunk: ChunkPixels, originX: number, originY: number): void {
  const { width, height, pixels } = chunk;
  const x1 = Math.floor((originX + width + TUFT_REACH) / TUFT_CELL);
  const y1 = Math.floor((originY + height + TUFT_REACH) / TUFT_CELL);
  for (let cellY = Math.floor((originY - TUFT_REACH) / TUFT_CELL); cellY <= y1; cellY++) {
    for (let cellX = Math.floor((originX - TUFT_REACH) / TUFT_CELL); cellX <= x1; cellX++) {
      const foot = marramAt(map, cellX, cellY);
      if (!foot) continue;
      for (let blade = 0; blade < BLADES; blade++) {
        const length = 5 + Math.floor(hash2(foot.x + blade, foot.y, 928) * (BLADE_LENGTH - 4));
        const lean = (blade - 1.2) * 0.5 + 0.3;
        const color = MARRAM_COLORS[hash2(foot.x + blade, foot.y, 929) > 0.5 ? 0 : 1];
        for (let k = 0; k < length; k++) {
          const x = Math.round(foot.x + blade * 1.4 - 2 + lean * (k / length) ** 2 * length);
          const y = foot.y - k;
          const lx = x - originX;
          const ly = y - originY;
          if (lx < 0 || ly < 0 || lx >= width || ly >= height || visualTerrainAt(map, x, y) !== "dune") continue;
          const f = 0.8 + (0.45 * k) / length; // lighter at the tip
          const i = (ly * width + lx) * 4;
          pixels[i] = color[0] * f;
          pixels[i + 1] = color[1] * f;
          pixels[i + 2] = color[2] * f;
        }
      }
    }
  }
}

/** One pebble per cell of this size (world units); the ones next to each other share an edge. */
const PEBBLE_CELL = 7;
/** Pixels this much closer to one pebble than to the next lie on it; the rest is the dark gap between them. */
const PEBBLE_GAP = 1.3;
const PEBBLE_COLORS: readonly Rgb[] = ["#9c9a96", "#b3aca0", "#857f78", "#a08f7c", "#c9c4b8", "#74777b"].map(hexToRgb);
const GAP_COLOR = hexToRgb("#56524c");
/** Wet pebbles are this much darker. */
const WET_SHADE = 0.3;
/** Cells around a tile whose pebbles can reach into it. */
const PEBBLE_CELLS = Math.ceil(TILE_SIZE / PEBBLE_CELL) + 3;

/** Paints a shingle tile: round pebbles, each lit from the upper left, dark (wet) near the water. */
export function shinglePainter(): TilePainter {
  const stones = Array.from({ length: PEBBLE_CELLS * PEBBLE_CELLS }, () => ({ x: 0, y: 0, color: PEBBLE_COLORS[0] }));
  return (map, tileX, tileY, chunk, px0, py0) => {
    const cx0 = Math.floor((tileX * TILE_SIZE) / PEBBLE_CELL) - 1;
    const cy0 = Math.floor((tileY * TILE_SIZE) / PEBBLE_CELL) - 1;
    stones.forEach((stone, i) => {
      const cx = cx0 + (i % PEBBLE_CELLS);
      const cy = cy0 + Math.floor(i / PEBBLE_CELLS);
      stone.x = (cx + 0.08 + hash2(cx, cy, 931) * 0.84) * PEBBLE_CELL;
      stone.y = (cy + 0.08 + hash2(cx, cy, 932) * 0.84) * PEBBLE_CELL;
      stone.color = PEBBLE_COLORS[Math.floor(hash2(cx, cy, 933) * PEBBLE_COLORS.length)];
    });
    const water = waterNearby(map, tileX, tileY);
    for (let ly = 0; ly < TILE_SIZE; ly++) {
      const y = tileY * TILE_SIZE + ly;
      const row = Math.floor(y / PEBBLE_CELL) - cy0;
      for (let lx = 0; lx < TILE_SIZE; lx++) {
        const x = tileX * TILE_SIZE + lx;
        const column = Math.floor(x / PEBBLE_CELL) - cx0;
        let near = Infinity;
        let next = Infinity;
        let stone = stones[0];
        for (let j = row - 1; j <= row + 1; j++) {
          for (let i = column - 1; i <= column + 1; i++) {
            const s = stones[j * PEBBLE_CELLS + i];
            const d = Math.hypot(x - s.x, y - s.y);
            if (d < near) {
              next = near;
              near = d;
              stone = s;
            } else if (d < next) next = d;
          }
        }
        const gap = next - near < PEBBLE_GAP;
        const [r, g, b] = gap ? GAP_COLOR : stone.color;
        const light = gap ? 1 : 1.05 - (x - stone.x + y - stone.y) * 0.035;
        // Pebbles stay wet a little further from the water than sand: half wet is dark already.
        const wet = water ? Math.min(1, wetness(water, x, y) * 2) : 0;
        const f = light * (1 - WET_SHADE * wet) * (1 + (hash2(x, y, 934) - 0.5) * 0.05);
        setPixel(chunk, px0 + lx, py0 + ly, r * f, g * f, b * f);
      }
    }
  };
}

