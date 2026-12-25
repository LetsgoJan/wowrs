import type { PlacedBoard, PlacedNode } from "./progressionLayout";
import { coinPixels, type BoardView } from "./progressionDrawing";

/** Looking at the progression board: how far it is zoomed in, moving over it, and what is under the mouse or a finger. */

export const MAX_ZOOM = 1.4;
/** Choosing a branch zooms in to where its names can be read; on a small screen a bit less, to see more than one node. */
const readZoom = ({ height }: Size) => between(height / 700, 0.45, 0.7);
/** A finger hits a small medallion from this far. */
const TOUCH_PIXELS = 20;

export interface Size {
  width: number;
  height: number;
}

const between = (n: number, low: number, high: number) => Math.min(high, Math.max(low, n));

/** The zoom at which a part of the board just fits. */
const fit = (box: { left: number; top: number; right: number; bottom: number }, { width, height }: Size) => Math.min(width / (box.right - box.left), height / (box.bottom - box.top));

/** The whole board. */
export function wholeBoard(board: PlacedBoard, size: Size): BoardView {
  return { x: (board.left + board.right) / 2, y: (board.top + board.bottom) / 2, zoom: fit(board, size) };
}

/** Keeps a view on the board: not further away than the whole, and its middle on it. */
export function keepOnBoard({ x, y, zoom }: BoardView, board: PlacedBoard, size: Size): BoardView {
  const whole = wholeBoard(board, size);
  const kept = between(zoom, whole.zoom, MAX_ZOOM);
  // Where the board is larger than the screen, its edge stays at that of the screen.
  const middle = (at: number, low: number, high: number, pixels: number) => {
    const half = pixels / 2 / kept;
    return high - low <= half * 2 ? (low + high) / 2 : between(at, low + half, high - half);
  };
  return { x: middle(x, board.left, board.right, size.width), y: middle(y, board.top, board.bottom, size.height), zoom: kept };
}

/** Zooms `factor` times, with the point at (px, py) on the screen staying where it is. */
export function zoomAt(view: BoardView, factor: number, px: number, py: number, board: PlacedBoard, size: Size): BoardView {
  const zoom = between(view.zoom * factor, wholeBoard(board, size).zoom, MAX_ZOOM);
  const dx = px - size.width / 2;
  const dy = py - size.height / 2;
  return keepOnBoard({ x: view.x + dx / view.zoom - dx / zoom, y: view.y + dy / view.zoom - dy / zoom, zoom }, board, size);
}

/** A view of a whole branch, or as much of it as can be read: then of where it begins. */
export function branchView(board: PlacedBoard, branch: string, size: Size): BoardView {
  const nodes = board.nodes.filter((n) => n.branch === branch);
  const main = nodes.find((n) => n.node.kind === "main")!;
  const xs = nodes.map((n) => n.x);
  const ys = nodes.map((n) => n.y);
  const box = { left: Math.min(...xs) - 120, right: Math.max(...xs) + 120, top: Math.min(...ys) - 120, bottom: Math.max(...ys) + 120 };
  const zoom = fit(box, size);
  const near = readZoom(size);
  if (zoom >= near) return keepOnBoard({ x: (box.left + box.right) / 2, y: (box.top + box.bottom) / 2, zoom }, board, size);
  // From the middle of the board outwards: the branch at the edge of the screen, what grows from it in the picture.
  const far = Math.hypot(main.x, main.y);
  const [dx, dy] = [main.x / far, main.y / far];
  return keepOnBoard({ x: main.x + (dx * size.width * 0.36) / near, y: main.y + (dy * size.height * 0.36) / near, zoom: near }, board, size);
}

/** The node at (px, py) on the screen, or null: the nearest that is hit. */
export function nodeAt(board: PlacedBoard, view: BoardView, px: number, py: number, size: Size, touch: boolean): PlacedNode | null {
  let best: PlacedNode | null = null;
  let nearest = Infinity;
  for (const n of board.nodes) {
    if (n.node.kind === "root") continue;
    const distance = Math.hypot((n.x - view.x) * view.zoom + size.width / 2 - px, (n.y - view.y) * view.zoom + size.height / 2 - py);
    const radius = Math.max((coinPixels(n, view.zoom) ?? 10) / 2, touch ? TOUCH_PIXELS : 5);
    if (distance <= radius && distance < nearest) [best, nearest] = [n, distance];
  }
  return best;
}
