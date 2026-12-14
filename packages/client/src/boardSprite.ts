import { boardObstacles, type GameMap } from "@wowrs/shared";
import { canvasShapes, type Shapes } from "./npcSprites";

/** The dev board in the starter town: a wooden board on two posts, with notes pinned on it. In units of its radius. */
export function boardDrawing(s: Shapes): void {
  for (const x of [-0.85, 0.85]) s.poly([x - 0.12, -0.7, x + 0.12, -0.7, x + 0.12, 0.95, x - 0.12, 0.95], "#5a3a1c");
  s.poly([-1.1, -0.65, 1.1, -0.65, 1.1, 0.55, -1.1, 0.55], "#9a6a38");
  const notes: [number, number, number, number, string][] = [
    [-0.9, -0.5, 0.5, 0.6, "#f3ead0"],
    [-0.28, -0.42, 0.55, 0.42, "#f2cf63"],
    [0.42, -0.5, 0.48, 0.62, "#f3ead0"],
    [-0.2, 0.08, 0.5, 0.36, "#a9d0e8"],
  ];
  for (const [x, y, w, h, color] of notes) {
    s.poly([x, y, x + w, y, x + w, y + h, x, y + h], color);
    s.circle(x + w / 2, y + 0.07, 0.07, "#c0392b");
  }
}

/** Draws the dev board when it is on this map, in world coordinates. */
export function drawBoard(ctx: CanvasRenderingContext2D, map: GameMap): void {
  for (const { x, y, radius } of boardObstacles(map)) {
    ctx.save();
    ctx.beginPath();
    ctx.ellipse(x + 2, y + radius * 0.9, radius * 1.1, radius * 0.3, 0, 0, Math.PI * 2);
    ctx.fillStyle = "rgba(0, 0, 0, 0.3)";
    ctx.fill();
    ctx.translate(x, y);
    ctx.scale(radius, radius);
    boardDrawing(canvasShapes(ctx, 1.2 / radius, "#2b2118"));
    ctx.restore();
  }
}
