import { mapScenery, type GameMap, type Scenery } from "@prymoris/shared";
import { forestCover } from "./forestCover";
import type { Drawing } from "./scenery/built";
import { DRAWINGS } from "./scenery/drawings";
import type { Layer } from "./scenery/layers";
import { drawMoving } from "./scenery/moving";
import { Pen, SHARP } from "./scenery/pen";

/**
 * What stands on the places of the maps (see scenery.ts and sceneryPlaces.ts in shared): every object is drawn once in a canvas of its
 * own (drawings.ts), and what moves on it every frame (moving.ts). In which order: see standing.ts.
 */

/** At most this many objects keep their canvas; those that were not drawn for the longest time go first. */
const KEPT = 260;

/** Where and how an object is drawn. */
type Place = Pick<Scenery, "x" | "y" | "angle" | "scale" | "look">;

const canvases = new Map<object, HTMLCanvasElement>();

/** Takes away what the crowns of a forest hang over, from the canvas of an object with its middle at (x, y). */
function coverWithForest(own: CanvasRenderingContext2D, map: GameMap, x: number, y: number): void {
  const reach = own.canvas.width / 2 / SHARP;
  const [x0, y0] = [Math.floor(x - reach), Math.floor(y - reach)];
  const cover = forestCover(map, x0, y0, Math.ceil(reach * 2) + 1);
  if (!cover) return;
  const mask = document.createElement("canvas");
  mask.width = mask.height = cover.width;
  mask.getContext("2d")!.putImageData(new ImageData(cover.pixels, cover.width, cover.height), 0, 0);
  own.setTransform(SHARP, 0, 0, SHARP, 0, 0);
  own.globalCompositeOperation = "destination-out";
  own.imageSmoothingEnabled = false;
  own.drawImage(mask, x0 - (x - reach), y0 - (y - reach));
}

/**
 * Draws an object, in world coordinates. The first time it gets a canvas of its own, which is kept under `key`. `under`: the map whose
 * forests hang over it.
 */
export function drawOnce(ctx: CanvasRenderingContext2D, key: object, { reach, draw }: Drawing, { x, y, angle, scale, look }: Place, under: GameMap | null = null): void {
  let canvas = canvases.get(key);
  if (!canvas) {
    canvas = document.createElement("canvas");
    canvas.width = canvas.height = Math.ceil(reach * scale * 2 * SHARP);
    const own = canvas.getContext("2d")!;
    own.translate(canvas.width / 2, canvas.height / 2);
    own.rotate(angle);
    own.scale(scale * SHARP, scale * SHARP);
    own.save();
    draw(new Pen(own, angle, scale * SHARP), look);
    own.restore();
    if (under) coverWithForest(own, under, x, y);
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
let spent = 0;
/** Before the scenery of a frame is drawn. */
export function startSceneryFrame(): void {
  spent = 0;
}
/** Draws one object of the scenery. What there is no time for comes in the next frames. */
export function drawSceneryObject(ctx: CanvasRenderingContext2D, map: GameMap, o: Scenery, layer: Layer): void {
  const isNew = !canvases.has(o);
  if (isNew && spent >= NEW_PER_FRAME_MS) return;
  const start = isNew ? performance.now() : 0;
  drawOnce(ctx, o, DRAWINGS[o.type], o, layer === "crown" || layer === "tower" ? null : map);
  if (isNew) spent += performance.now() - start;
}

/** The sails of the mill, and smoke, reach further than what they are on. */
const MOVES_FURTHER = 60;
/** What moves of the scenery, every frame: sails, flames, smoke, steam and light. */
export function drawMovingScenery(ctx: CanvasRenderingContext2D, map: GameMap, camX: number, camY: number, width: number, height: number, timeMs: number): void {
  for (const o of inSight(map, camX, camY, width, height, MOVES_FURTHER)) drawMoving(ctx, o, timeMs);
}
