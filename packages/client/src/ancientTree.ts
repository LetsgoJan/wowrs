import { drawOnce } from "./scenery";
import type { Drawing } from "./scenery/built";
import { around } from "./scenery/pen";

/**
 * The ancient tree of Eldergrove (see docs/DESIGN.md), seen from above: thick roots around a huge crown of leaves in layers, lighter
 * towards the top. Asleep or awake (see ancientBoss.ts) it is a ball of the server.
 */

/** The crown reaches this far from the middle of the drawing: a little wider than the ball. */
export const ANCIENT_TREE_RADIUS = 96;
const WIDER = 1.1;

/** The leaves from the bottom to the top: alive, and when the tree is on fire. */
const LEAVES = [["#2c5f2f", "#356f35", "#3f7f3b", "#5a9a48", "#86bd5c"], ["#3a1d12", "#5b2613", "#7a2f13", "#a8431a", "#e07a2a"]];
/** Look 1 is on fire. */
export const ANCIENT_TREE_DRAWING: Drawing = { reach: 140, draw: (p, look) => {
  const [low, left, right, high, top] = LEAVES[look % 2];
  p.glow(7, 9, 128, "#0c190c", 0.6);
  around(11, (a, i) => {
    const long = 118 + (i % 3) * 7;
    p.high(3).horn(Math.cos(a) * 34, Math.sin(a) * 34, Math.cos(a) * long, Math.sin(a) * long, 26, 3, look ? "#3a2418" : "#66492c", i % 2 ? 15 : -15);
  }, 0.2);
  p.high(12).leaves(0, 0, ANCIENT_TREE_RADIUS, low, 31, 0.17).high(8).leaves(-26, -20, 56, left, 32, 0.2).leaves(34, -18, 50, right, 33, 0.2).leaves(20, 32, 50, left, 34, 0.2).leaves(-30, 34, 46, right, 35, 0.2);
  p.high(6).leaves(-4, -6, 42, high, 36, 0.24).high(4).leaves(-9, -12, 22, top, 37, 0.3).high(0);
  if (look) p.glow(0, 0, 90, "#ff7a1c", 0.45);
} };

/** What the drawing of a tree of this size, burning or not, is kept under. */
const keys = new Map<string, object>();

/** Draws the tree with its middle at (x, y), in world coordinates: its crown a little wider than its ball (`radius`). */
export function drawAncientTree(ctx: CanvasRenderingContext2D, x: number, y: number, radius: number, burning = false): void {
  const name = `${Math.round(radius)} ${burning}`;
  let key = keys.get(name);
  if (!key) keys.set(name, (key = {}));
  drawOnce(ctx, key, ANCIENT_TREE_DRAWING, { x, y, angle: 0, scale: (Math.round(radius) * WIDER) / ANCIENT_TREE_RADIUS, look: burning ? 1 : 0 });
}
