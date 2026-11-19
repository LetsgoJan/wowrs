import { BALL_RADIUS, TERRAIN_COLORS, TILE_SIZE, tileCenter, type GameMap } from "@wowrs/shared";

/** Color of the nature altar (it does nothing yet; it is drawn as a pink ball). */
export const NATURE_ALTAR_COLOR = "#ff69b4";

function hexToRgb(hex: string): [number, number, number] {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

/** RGBA pixels of the map, one pixel per tile, in the terrain colors. */
export function terrainPixels(map: GameMap): Uint8ClampedArray<ArrayBuffer> {
  const pixels = new Uint8ClampedArray(new ArrayBuffer(map.width * map.height * 4));
  const rgb = Object.fromEntries(Object.entries(TERRAIN_COLORS).map(([t, c]) => [t, hexToRgb(c)]));
  map.terrain.forEach((t, i) => {
    pixels.set(rgb[t], i * 4);
    pixels[i * 4 + 3] = 255;
  });
  return pixels;
}

/** The part of the map (in tiles) that is visible on a screen of `width` x `height` around the camera. */
export function visibleTiles(map: GameMap, camX: number, camY: number, width: number, height: number) {
  const x0 = Math.max(0, Math.floor((camX - width / 2) / TILE_SIZE));
  const y0 = Math.max(0, Math.floor((camY - height / 2) / TILE_SIZE));
  const x1 = Math.min(map.width, Math.ceil((camX + width / 2) / TILE_SIZE));
  const y1 = Math.min(map.height, Math.ceil((camY + height / 2) / TILE_SIZE));
  return { x: x0, y: y0, width: Math.max(0, x1 - x0), height: Math.max(0, y1 - y0) };
}

let cache: { map: GameMap; canvas: HTMLCanvasElement } | null = null;

function terrainCanvas(map: GameMap): HTMLCanvasElement {
  if (cache?.map !== map) {
    const canvas = document.createElement("canvas");
    canvas.width = map.width;
    canvas.height = map.height;
    canvas.getContext("2d")!.putImageData(new ImageData(terrainPixels(map), map.width, map.height), 0, 0);
    cache = { map, canvas };
  }
  return cache.canvas;
}

/** Draws the visible terrain and the nature altar, in world coordinates. */
export function drawTerrain(
  ctx: CanvasRenderingContext2D,
  map: GameMap,
  camX: number,
  camY: number,
  width: number,
  height: number,
): void {
  const v = visibleTiles(map, camX, camY, width, height);
  if (v.width > 0 && v.height > 0) {
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(
      terrainCanvas(map),
      v.x, v.y, v.width, v.height,
      v.x * TILE_SIZE, v.y * TILE_SIZE, v.width * TILE_SIZE, v.height * TILE_SIZE,
    );
  }

  for (const m of map.markers) {
    if (m.type !== "natureAltar") continue;
    ctx.beginPath();
    ctx.arc(tileCenter(m.tileX), tileCenter(m.tileY), BALL_RADIUS, 0, Math.PI * 2);
    ctx.fillStyle = NATURE_ALTAR_COLOR;
    ctx.fill();
  }
}
