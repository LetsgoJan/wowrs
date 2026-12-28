import { isBossBoard, mapBoards, type BoardKind, type GameMap } from "@prymoris/shared";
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

/** The news board: a dark wooden board on two posts under a little roof, with two white sheets of paper. In units of its radius. */
export function newsBoardDrawing(s: Shapes): void {
  for (const x of [-0.85, 0.85]) s.poly([x - 0.12, -0.7, x + 0.12, -0.7, x + 0.12, 0.95, x - 0.12, 0.95], "#3e2a17");
  s.poly([-1.1, -0.6, 1.1, -0.6, 1.1, 0.55, -1.1, 0.55], "#6b4423");
  s.poly([-1.25, -0.6, 0, -1.05, 1.25, -0.6], "#8b2f23");
  for (const x of [-0.95, 0.08]) {
    s.poly([x, -0.45, x + 0.87, -0.45, x + 0.87, 0.42, x, 0.42], "#f7f3e8");
    for (const y of [-0.3, -0.12, 0.06, 0.24]) s.line([x + 0.12, y, x + 0.75, y], 0.05, "#7a7468");
  }
}

/** A boss board: a dark wooden board on two posts, with a skull between two notes. In units of its radius. */
export function bossBoardDrawing(s: Shapes): void {
  for (const x of [-0.85, 0.85]) s.poly([x - 0.12, -0.7, x + 0.12, -0.7, x + 0.12, 0.95, x - 0.12, 0.95], "#3e2a17");
  s.poly([-1.1, -0.65, 1.1, -0.65, 1.1, 0.55, -1.1, 0.55], "#7a4a2a");
  for (const [x, color] of [[-1, "#f3ead0"], [0.55, "#f2cf63"]] as const) {
    s.poly([x, -0.4, x + 0.45, -0.4, x + 0.45, 0.25, x, 0.25], color);
    s.circle(x + 0.225, -0.33, 0.07, "#c0392b");
  }
  s.poly([-0.2, 0, 0.2, 0, 0.17, 0.38, -0.17, 0.38], "#ece6d6");
  s.circle(0, -0.12, 0.38, "#ece6d6");
  for (const x of [-0.15, 0.15]) s.circle(x, -0.08, 0.1, "#2b2118");
}

const drawingOf = (kind: BoardKind) => (isBossBoard(kind) ? bossBoardDrawing : kind === "news" ? newsBoardDrawing : boardDrawing);

/** Draws the boards on this map, in world coordinates. */
export function drawBoard(ctx: CanvasRenderingContext2D, map: GameMap): void {
  for (const board of mapBoards(map)) drawOneBoard(ctx, board.kind, board);
}

/** Draws one board, in world coordinates. */
export function drawOneBoard(ctx: CanvasRenderingContext2D, kind: BoardKind, { x, y, radius }: { x: number; y: number; radius: number }): void {
  ctx.save();
  ctx.beginPath();
  ctx.ellipse(x + 2, y + radius * 0.9, radius * 1.1, radius * 0.3, 0, 0, Math.PI * 2);
  ctx.fillStyle = "rgba(0, 0, 0, 0.3)";
  ctx.fill();
  ctx.translate(x, y);
  ctx.scale(radius, radius);
  drawingOf(kind)(canvasShapes(ctx, 1.2 / radius, "#2b2118"));
  ctx.restore();
}
