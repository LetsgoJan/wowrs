import { mapScenery, type GameMap, type Scenery } from "@prymoris/shared";
import type { Drawing } from "./scenery/built";
import { DRAWINGS } from "./scenery/drawings";
import { drawMoving } from "./scenery/moving";
import { Pen } from "./scenery/pen";

/**
 * What stands on the places of the maps (see scenery.ts and sceneryPlaces.ts in shared): every object is drawn once in a canvas of its
 * own (drawings.ts), and what moves on it every frame (moving.ts).
 */

/** Pixels per world unit in the canvas of an object: sharp when the game is drawn bigger than the world. */
const SHARP = 2;
/** At most this many objects keep their canvas; those that were not drawn for the longest time go first. */
const KEPT = 260;

/** Where and how an object is drawn. */
type Standing = Pick<Scenery, "x" | "y" | "angle" | "scale" | "look">;

const canvases = new Map<object, HTMLCanvasElement>();

/** Draws an object, in world coordinates. The first time it gets a canvas of its own, which is kept under `key`. */
export function drawOnce(ctx: CanvasRenderingContext2D, key: object, { reach, draw }: Drawing, { x, y, angle, scale, look }: Standing): void {
  let canvas = canvases.get(key);
  if (!canvas) {
    canvas = document.createElement("canvas");
    canvas.width = canvas.height = Math.ceil(reach * scale * 2 * SHARP);
    const own = canvas.getContext("2d")!;
    own.translate(canvas.width / 2, canvas.height / 2);
    own.rotate(angle);
    own.scale(scale * SHARP, scale * SHARP);
    draw(new Pen(own, angle, scale * SHARP), look);
    while (canvases.size >= KEPT) canvases.delete(canvases.keys().next().value!);
  }
  canvases.delete(key); // put back as the last one that was drawn
  canvases.set(key, canvas);
  const size = canvas.width / SHARP;
  ctx.save();
  ctx.imageSmoothingEnabled = true;
  ctx.drawImage(canvas, x - size / 2, y - size / 2, size, size);
  ctx.restore();
}

/** The scenery that can be seen, with `extra` units around it. */
function* inSight(map: GameMap, camX: number, camY: number, width: number, height: number, extra = 0): Generator<Scenery> {
  for (const o of mapScenery(map)) {
    const reach = DRAWINGS[o.type].reach * o.scale + extra;
    if (Math.abs(o.x - camX) <= width / 2 + reach && Math.abs(o.y - camY) <= height / 2 + reach) yield o;
  }
}

/** Time per frame for objects that are drawn for the first time (ms): a place that comes into sight at once must not stop the game. */
const NEW_PER_FRAME_MS = 8;
/** Draws the scenery, in world coordinates, as a part of the terrain. What there is no time for comes in the next frames. */
export function drawScenery(ctx: CanvasRenderingContext2D, map: GameMap, camX: number, camY: number, width: number, height: number): void {
  let spent = 0;
  for (const o of inSight(map, camX, camY, width, height)) {
    if (canvases.has(o)) drawOnce(ctx, o, DRAWINGS[o.type], o);
    else if (spent < NEW_PER_FRAME_MS) {
      const start = performance.now();
      drawOnce(ctx, o, DRAWINGS[o.type], o);
      spent += performance.now() - start;
    }
  }
}

/** The sails of the mill, and smoke, reach further than what they are on. */
const MOVES_FURTHER = 60;
/** What moves of the scenery, every frame: sails, flames, smoke, steam and light. */
export function drawMovingScenery(ctx: CanvasRenderingContext2D, map: GameMap, camX: number, camY: number, width: number, height: number, timeMs: number): void {
  for (const o of inSight(map, camX, camY, width, height, MOVES_FURTHER)) drawMoving(ctx, o, timeMs);
}
