import type { BallState } from "@prymoris/shared";
import { LABEL_GAP, LABEL_HEIGHT, LabelLayout, type Label, type LabelRank, type Obstacle } from "./labelLayout";
import { LABEL_BORDER_WIDTH, nameLabel, nameLabelStyle, shortLabel } from "./nameLabel";

/** Draws the name labels (see Interface in docs/DESIGN.md); labelLayout.ts decides where they go. */

const FONT = "16px system-ui, sans-serif";
/** The mouse points at a ball when it is this close to its edge (pixels). */
const POINT_REACH = 8;
/** From this far above its usual place a line shows which ball a label is of (pixels). */
const LINE_FROM = 6;

const layout = new LabelLayout();
/** The widths of texts, that are slow to measure. */
const widths = new Map<string, number>();

export interface LabelScene {
  zoom: number;
  timeMs: number;
  balls: readonly BallState[];
  myId: string | null;
  /** The middle of the view, and where the mouse is (world coordinates). */
  middle: { x: number; y: number };
  pointer: { x: number; y: number } | null;
  /** Who shows a health bar. */
  fighting: ReadonlySet<string>;
  /** What the labels must not cover: world coordinates times the zoom. */
  obstacles: readonly Obstacle[];
}

/** The ball under the mouse: the closest one. */
export function pointedAt(balls: readonly BallState[], pointer: { x: number; y: number } | null, zoom: number): string | null {
  let best: string | null = null;
  let closest = POINT_REACH / zoom;
  for (const b of pointer ? balls : []) {
    const distance = Math.hypot(b.x - pointer!.x, b.y - pointer!.y) - b.radius;
    if (distance > closest) continue;
    closest = distance;
    best = b.id;
  }
  return best;
}

function rankOf(ball: BallState, scene: LabelScene, pointed: string | null): LabelRank {
  if (ball.id === scene.myId) return "own";
  if (ball.id === pointed) return "pointed";
  if (scene.fighting.has(ball.id)) return "fighting";
  if (!ball.isNpc) return "player";
  return ball.friendly ? "friendly" : "other";
}

/** Expects world coordinates at the zoom of the scene; the texts keep their size. */
export function drawLabels(ctx: CanvasRenderingContext2D, scene: LabelScene): void {
  const { zoom, balls, middle } = scene;
  ctx.save();
  ctx.scale(1 / zoom, 1 / zoom);
  ctx.font = FONT;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.lineJoin = "round";
  if (widths.size > 1000) widths.clear();
  const measure = (text: string) => {
    let width = widths.get(text);
    if (width === undefined) widths.set(text, (width = ctx.measureText(text).width + LABEL_BORDER_WIDTH));
    return width;
  };
  const pointed = pointedAt(balls, scene.pointer, zoom);
  const labels: Label[] = [];
  for (const b of balls) {
    const text = nameLabel(b);
    if (!text) continue;
    labels.push({ id: b.id, rank: rankOf(b, scene, pointed), x: b.x * zoom, top: (b.y - b.radius) * zoom, distance: Math.hypot(b.x - middle.x, b.y - middle.y), text, short: shortLabel(text) });
  }
  const byId = new Map(balls.map((b) => [b.id, b]));
  const placed = layout.place(scene.timeMs, labels, scene.obstacles, measure);
  // The lines first: no line goes over a name.
  for (const { id, x, y, lift, alpha } of placed) {
    if (lift < LINE_FROM) continue;
    const { fill, border } = nameLabelStyle(byId.get(id)!);
    ctx.globalAlpha = alpha * 0.8;
    ctx.beginPath();
    ctx.moveTo(x, y + LABEL_HEIGHT / 2);
    ctx.lineTo(x, y + LABEL_HEIGHT / 2 + lift + LABEL_GAP - 1);
    ctx.lineWidth = 3;
    ctx.strokeStyle = border;
    ctx.stroke();
    ctx.lineWidth = 1;
    ctx.strokeStyle = fill;
    ctx.stroke();
  }
  ctx.lineWidth = LABEL_BORDER_WIDTH;
  for (const { id, text, x, y, alpha } of placed) {
    const { fill, border } = nameLabelStyle(byId.get(id)!);
    ctx.globalAlpha = alpha;
    ctx.strokeStyle = border;
    ctx.strokeText(text, x, y);
    ctx.fillStyle = fill;
    ctx.fillText(text, x, y);
  }
  ctx.restore();
}
