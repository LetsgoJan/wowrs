import { it, expect } from "vitest";
import { LOW_DECORATIONS, TREE_DECORATIONS, type DecorationType } from "./decorations";
import { DECORATION_DRAWINGS, DECORATION_REACH, type Brush } from "./decorationSprites";

/** The biggest scale of low decoration and of trees. */
const LOW_SCALE = 1.2;
const TREE_SCALE = 1.3;
const PLAYER_RADIUS = 10;

/** How far a decoration reaches from its middle; without its shadow (every other color is solid) or with it. */
function reach(type: DecorationType, withShadow: boolean): number {
  let far = 0;
  const at = (color: string, x: number, y: number, r = 0) => {
    if (withShadow || !color.startsWith("rgba")) far = Math.max(far, Math.hypot(x, y) + r);
  };
  const brush: Brush = {
    circle: (x, y, r, color) => at(color, x, y, r),
    ellipse: (x, y, rx, ry, _turn, color) => at(color, x, y, Math.max(rx, ry)),
    line: (points, width, color) => points.forEach(([x, y]) => at(color, x, y, width / 2)),
    poly: (points, color) => points.forEach(([x, y]) => at(color, x, y)),
    leaf: (x, y, r, _turn, color) => at(color, x, y, r),
  };
  for (const look of [0, 0.5, 0.99]) DECORATION_DRAWINGS[type](brush, look);
  return far;
}

it.each(LOW_DECORATIONS)("%s is about as big as a player at most", (type) => {
  expect(reach(type, true)).toBeGreaterThan(4);
  expect(reach(type, false) * LOW_SCALE).toBeLessThanOrEqual(PLAYER_RADIUS * 1.25);
});

it("trees are bigger than a player", () => {
  for (const type of TREE_DECORATIONS) expect(reach(type, false), type).toBeGreaterThan(PLAYER_RADIUS);
});

it("nothing reaches further than DECORATION_REACH, so it is not cut off at the edge of a chunk", () => {
  for (const type of LOW_DECORATIONS) expect(reach(type, true) * LOW_SCALE, type).toBeLessThanOrEqual(DECORATION_REACH);
  for (const type of TREE_DECORATIONS) expect(reach(type, true) * TREE_SCALE, type).toBeLessThanOrEqual(DECORATION_REACH);
});
