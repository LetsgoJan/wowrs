import { mapBoards, mapLandmarks, mapScenery, mapStations, mapWorkObjects, type GameMap, type WorkState } from "@prymoris/shared";
import { drawOneBoard } from "./boardSprite";
import { drawLandmark } from "./landmarkSprites";
import { drawSceneryObject, startSceneryFrame } from "./scenery";
import { DRAWINGS } from "./scenery/drawings";
import { LANDMARK_LAYER, LAYERS, SCENERY_LAYER, STUMP_LAYER, WORK_LAYER, type Layer } from "./scenery/layers";
import { LANDMARK_DRAWINGS } from "./scenery/town";
import { drawStation } from "./stationSprites";
import { drawWorkObject, workObjectLook } from "./workObjectSprites";

/**
 * Everything that stands on a map, whatever it is for: the objects of the jobs, the boards, the scenery and the landmarks. It is drawn
 * from low to high (see scenery/layers.ts), so that a tree hangs over a pile of logs and never the other way around.
 */
export interface Standing {
  /** What it is, for the tests. */
  name: string;
  layer: Layer;
  x: number;
  y: number;
  /** No part of it is further than this from its middle (units). */
  reach: number;
  draw(ctx: CanvasRenderingContext2D, work: WorkState | null): void;
}

function everything(map: GameMap): Standing[] {
  const all: Standing[] = [];
  for (const o of mapWorkObjects(map)) {
    const thing = { name: o.type, x: o.x, y: o.y, reach: o.radius * 1.5 + 12 };
    if (o.type !== "choppableTree") {
      all.push({ ...thing, layer: WORK_LAYER[o.type], draw: (ctx, work) => drawWorkObject(ctx, o, workObjectLook(o, work)) });
      continue;
    }
    // A tree hangs over what is next to it, its stump does not.
    for (const felled of [false, true]) {
      all.push({
        ...thing,
        name: felled ? "stump" : o.type,
        layer: felled ? STUMP_LAYER : WORK_LAYER[o.type],
        draw: (ctx, work) => {
          const look = workObjectLook(o, work);
          if (!!look.felled === felled) drawWorkObject(ctx, o, look);
        },
      });
    }
  }
  for (const s of mapStations(map)) all.push({ name: s.type, layer: "standing", x: s.x, y: s.y, reach: s.radius * 2, draw: (ctx) => drawStation(ctx, s) });
  for (const b of mapBoards(map)) all.push({ name: b.kind, layer: "standing", x: b.x, y: b.y, reach: b.radius * 1.6, draw: (ctx) => drawOneBoard(ctx, b.kind, b) });
  for (const o of mapScenery(map)) {
    const layer = SCENERY_LAYER[o.type];
    all.push({ name: o.type, layer, x: o.x, y: o.y, reach: DRAWINGS[o.type].reach * o.scale, draw: (ctx) => drawSceneryObject(ctx, map, o, layer) });
  }
  for (const l of mapLandmarks(map)) {
    const { reach, radius } = LANDMARK_DRAWINGS[l.type];
    all.push({ name: l.type, layer: LANDMARK_LAYER[l.type], x: l.x, y: l.y, reach: (reach * l.radius) / radius, draw: (ctx) => drawLandmark(ctx, l) });
  }
  // Sorting keeps the order within a layer.
  return all.sort((a, b) => LAYERS.indexOf(a.layer) - LAYERS.indexOf(b.layer));
}

const cache = new WeakMap<GameMap, Standing[]>();
/** Everything that stands on a map, in the order to draw it. */
export function mapStanding(map: GameMap): readonly Standing[] {
  let all = cache.get(map);
  if (!all) cache.set(map, (all = everything(map)));
  return all;
}

/** Draws everything that stands in view, in world coordinates. */
export function drawStanding(ctx: CanvasRenderingContext2D, map: GameMap, camX: number, camY: number, width: number, height: number, work: WorkState | null): void {
  startSceneryFrame();
  for (const o of mapStanding(map)) {
    if (Math.abs(o.x - camX) <= width / 2 + o.reach && Math.abs(o.y - camY) <= height / 2 + o.reach) o.draw(ctx, work);
  }
}
