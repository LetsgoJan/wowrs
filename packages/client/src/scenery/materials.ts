import type { GameMap, Terrain } from "@prymoris/shared";
import { SHALLOW_WATER_COLOR, sandPainter, shallowWaterPainter } from "../beachTexture";
import { obsidianPainter, sulfurPainter } from "../fireTexture";
import { icefallPainter } from "../frostTexture";
import { frozenLakePainter } from "../iceTexture";
import { flagstonePainter, masonryPainter } from "../masonryTexture";
import { screePainter } from "../mountainTexture";
import { rockPainter } from "../rockTexture";
import { SNOW_COLOR, snowPainter } from "../snowTexture";
import { stonePainter } from "../stoneTexture";
import { regionPixels, setPixel, type TilePainter } from "../terrainChunks";
import { mudflatPainter } from "../tidalTexture";
import { groundPainter, lavaPainter } from "../volcanoTexture";
import { waterColor } from "../waterTexture";

/**
 * What the scenery is made of: the same painters as the terrain of that name, so that stone, water and ice look the same
 * everywhere in the game. Each is painted once, when something of it is drawn for the first time.
 */

/** Tiles per side of a painted piece: wide enough for the biggest object, so that no seam shows in it. */
const TILES = 48;
const SIDE = TILES * 10;
/** How far from the shore the water of the scenery is (units): it looks like the shallow side of a lake. */
const FROM_SHORE = 26;

interface Material {
  terrain: Terrain;
  painter: () => TilePainter;
  /** Only its relief is used, over the color of the object; otherwise the object gets the colors of the terrain too. */
  relief?: true;
}
const water: TilePainter = (_map, tileX, tileY, chunk, px0, py0) => {
  for (let v = 0; v < 10; v++) for (let u = 0; u < 10; u++) setPixel(chunk, px0 + u, py0 + v, ...waterColor(FROM_SHORE, tileX * 10 + u, tileY * 10 + v));
};
const MATERIALS = {
  rock: { terrain: "rock", painter: () => rockPainter("#808080"), relief: true },
  stone: { terrain: "stone", painter: () => stonePainter("#808080"), relief: true },
  masonry: { terrain: "masonry", painter: () => masonryPainter, relief: true },
  flagstones: { terrain: "flagstones", painter: flagstonePainter, relief: true },
  scree: { terrain: "screeSlope", painter: screePainter },
  ground: { terrain: "ground", painter: () => groundPainter("#808080"), relief: true },
  sand: { terrain: "sand", painter: () => sandPainter() },
  mud: { terrain: "mudflat", painter: mudflatPainter },
  sulfur: { terrain: "sulfurGround", painter: sulfurPainter },
  snow: { terrain: "snow", painter: () => snowPainter(SNOW_COLOR) },
  ice: { terrain: "frozenLake", painter: () => frozenLakePainter },
  iceBlocks: { terrain: "icefall", painter: icefallPainter },
  obsidian: { terrain: "obsidianField", painter: obsidianPainter },
  lava: { terrain: "lava", painter: lavaPainter },
  water: { terrain: "water", painter: () => water },
  shallowWater: { terrain: "shallowWater", painter: () => shallowWaterPainter(SHALLOW_WATER_COLOR) },
} satisfies Record<string, Material>;
export type MaterialName = keyof typeof MATERIALS;

const isRelief = (name: MaterialName) => "relief" in MATERIALS[name];

/** The light and dark of a texture without its color: black and white that let the color under them through. */
export function reliefOnly(pixels: Uint8ClampedArray): void {
  let sum = 0;
  for (let i = 0; i < pixels.length; i += 4) sum += pixels[i + 1];
  const mean = sum / (pixels.length / 4);
  for (let i = 0; i < pixels.length; i += 4) {
    const light = pixels[i + 1] / mean - 1;
    pixels[i] = pixels[i + 1] = pixels[i + 2] = light < 0 ? 0 : 255;
    pixels[i + 3] = Math.min(1, Math.abs(light)) * 255;
  }
}

const painted = new Map<MaterialName, HTMLCanvasElement>();
function canvasOf(name: MaterialName): HTMLCanvasElement {
  let canvas = painted.get(name);
  if (!canvas) {
    const { terrain, painter } = MATERIALS[name];
    const map: GameMap = { width: TILES, height: TILES, terrain: Array<Terrain>(TILES * TILES).fill(terrain), markers: [] };
    const { pixels } = regionPixels(map, 0, 0, TILES, TILES, painter());
    if (isRelief(name)) reliefOnly(pixels);
    canvas = document.createElement("canvas");
    canvas.width = canvas.height = SIDE;
    canvas.getContext("2d")!.putImageData(new ImageData(pixels, SIDE, SIDE), 0, 0);
    painted.set(name, canvas);
  }
  return canvas;
}

/**
 * The material to fill a shape with, upright on the screen however the object is turned (`angle`), and as fine as the terrain however
 * big it is (`scale`). `relief`: it goes over the color of the shape. Null where nothing can be drawn (in tests).
 */
export function materialFill(ctx: Pick<CanvasRenderingContext2D, "createPattern">, name: MaterialName, angle: number, scale: number): { fill: CanvasPattern; relief: boolean } | null {
  if (typeof document === "undefined") return null;
  const fill = ctx.createPattern(canvasOf(name), "repeat")!;
  fill.setTransform(new DOMMatrix().rotate((-angle * 180) / Math.PI).scale(1 / scale).translate(-SIDE / 2, -SIDE / 2));
  return { fill, relief: isRelief(name) };
}
