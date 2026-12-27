import type { Circle } from "./movement";

/** Balls further away than this, beyond what a ball can move now, cannot be in its way, also not after sliding along others. */
const NEAR_MARGIN = 100;
/** The fixed obstacles are kept by squares of this size (units). */
const CELL = 400;

interface Grid {
  cells: Map<string, number[]>;
  /** The biggest obstacle. */
  widest: number;
}
const grids = new WeakMap<readonly Circle[], Grid>();

function gridOf(fixed: readonly Circle[]): Grid {
  let grid = grids.get(fixed);
  if (!grid) {
    grid = { cells: new Map(), widest: 0 };
    for (const [i, o] of fixed.entries()) {
      const cell = `${Math.floor(o.x / CELL)},${Math.floor(o.y / CELL)}`;
      const inside = grid.cells.get(cell);
      if (inside) inside.push(i);
      else grid.cells.set(cell, [i]);
      grid.widest = Math.max(grid.widest, o.radius);
    }
    grids.set(fixed, grid);
  }
  return grid;
}

/**
 * The obstacles that can be in the way of a ball that moves at most `reach`: checking collisions with all of them is slow.
 * First those that move, then the fixed ones, both in the order of their list. `fixed` must never change.
 */
export function obstaclesNear(ball: Circle, reach: number, fixed: readonly Circle[], moving: readonly Circle[] = []): Circle[] {
  // A square instead of a circle: Math.hypot is slow, and this runs for hundreds of balls per moving ball.
  const range = ball.radius + reach + NEAR_MARGIN;
  const near = (o: Circle) => Math.abs(o.x - ball.x) <= range + o.radius && Math.abs(o.y - ball.y) <= range + o.radius;
  const { cells, widest } = gridOf(fixed);
  const found: number[] = [];
  const far = range + widest;
  for (let cy = Math.floor((ball.y - far) / CELL); cy * CELL <= ball.y + far; cy++) {
    for (let cx = Math.floor((ball.x - far) / CELL); cx * CELL <= ball.x + far; cx++) {
      for (const i of cells.get(`${cx},${cy}`) ?? []) if (near(fixed[i])) found.push(i);
    }
  }
  return [...moving.filter(near), ...found.sort((a, b) => a - b).map((i) => fixed[i])];
}
