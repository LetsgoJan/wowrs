import { mapLandmarks, type GameMap } from "@prymoris/shared";
import { drawOnce } from "./scenery";
import { drawMoving } from "./scenery/moving";
import { LANDMARK_DRAWINGS } from "./scenery/town";

/** Which way each signpost points (radians, 0 is east): out of the town, along its road. */
const SIGNPOST_ANGLE: Record<string, number> = {
  Stonecrown: -Math.PI / 2,
  "Driftmoor Coast": Math.PI / 2,
  Eldergrove: Math.PI,
};

/** Draws the landmarks of this map (see Starter town in docs/DESIGN.md), in world coordinates. */
export function drawLandmarks(ctx: CanvasRenderingContext2D, map: GameMap): void {
  for (const l of mapLandmarks(map)) {
    const drawing = LANDMARK_DRAWINGS[l.type];
    // A stall is drawn with its front (+y) to where it faces.
    const angle = l.type === "signpost" ? (SIGNPOST_ANGLE[l.label ?? ""] ?? 0) : l.type === "marketStall" ? (l.facing ?? Math.PI / 2) - Math.PI / 2 : 0;
    drawOnce(ctx, l, drawing, { x: l.x, y: l.y, angle, scale: l.radius / drawing.radius, look: l.look ?? 0 });
  }
}

/** What moves on the landmarks: the light of the lighthouse and the fire. The water of the fountain is drawn by drawFountainWater. */
export function drawMovingLandmarks(ctx: CanvasRenderingContext2D, map: GameMap, timeMs: number): void {
  for (const l of mapLandmarks(map)) if (l.type === "lighthouse" || l.type === "campfire") drawMoving(ctx, { type: l.type, x: l.x, y: l.y, angle: 0, scale: l.radius / LANDMARK_DRAWINGS[l.type].radius, look: 0 }, timeMs);
}

/** How many drops of water fly at a time from the spout of a fountain. */
const FOUNTAIN_DROPS = 24;
/** How long a drop flies, from the spout to the water of the basin (ms). */
const DROP_FLIGHT_MS = 1100;

/**
 * The moving water of the fountains, every frame (the rest of a landmark is part of the terrain): drops that spout up
 * from the middle and fall into the basin, where they make rings that spread and fade. Only visual, the same for everyone.
 */
export function drawFountainWater(ctx: CanvasRenderingContext2D, map: GameMap, timeMs: number): void {
  for (const l of mapLandmarks(map)) {
    if (l.type !== "fountain") continue;
    ctx.save();
    ctx.translate(l.x, l.y);
    for (let i = 0; i < FOUNTAIN_DROPS; i++) {
      const phase = ((timeMs + (i * DROP_FLIGHT_MS) / FOUNTAIN_DROPS) % DROP_FLIGHT_MS) / DROP_FLIGHT_MS;
      const round = Math.floor((timeMs + (i * DROP_FLIGHT_MS) / FOUNTAIN_DROPS) / DROP_FLIGHT_MS);
      // Every round a drop takes another direction and distance (from a hash, not random, so it is smooth).
      const angle = ((i * 2.399 + round * 1.3) % (Math.PI * 2));
      const reach = l.radius * (0.38 + 0.22 * (((i * 7 + round * 3) % 5) / 4));
      const d = reach * phase;
      const up = Math.sin(phase * Math.PI); // seen from above, a high drop looks bigger
      ctx.beginPath();
      ctx.arc(Math.cos(angle) * d, Math.sin(angle) * d - up * 4, 1.2 + up * 1.6, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(230, 245, 255, ${0.55 + 0.4 * up})`;
      ctx.fill();
      // Where it fell, a ring spreads on the water.
      if (phase > 0.85) {
        const t = (phase - 0.85) / 0.15;
        ctx.beginPath();
        ctx.arc(Math.cos(angle) * reach, Math.sin(angle) * reach, 1.5 + t * 5, 0, Math.PI * 2);
        ctx.strokeStyle = `rgba(225, 242, 252, ${0.6 * (1 - t)})`;
        ctx.lineWidth = 1;
        ctx.stroke();
      }
    }
    ctx.restore();
  }
}
