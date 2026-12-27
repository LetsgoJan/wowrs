import { Pen, type PenContext } from "./pen";
import type { Drawing } from "./built";

type Matrix = readonly [number, number, number, number, number, number];

/** For tests: draws without a canvas, and tells how far from the middle the shapes come and how many there are. */
export function measure(drawing: Drawing, look: number): { reach: number; shapes: number } {
  let [now, reach, shapes]: [Matrix, number, number] = [[1, 0, 0, 1, 0, 0], 0, 0];
  // What is clipped does not come further than the path it is clipped by.
  let [path, clipped] = [0, Infinity];
  const kept: [Matrix, number][] = [];
  const at = (x: number, y: number, r = 0) => {
    const [a, b, c, d, e, f] = now;
    if (![x, y, r].every(Number.isFinite)) throw new Error(`a shape at ${x}, ${y}, ${r}`);
    const far = Math.hypot(a * x + c * y + e, b * x + d * y + f) + r * Math.hypot(a, b);
    path = Math.max(path, far);
  };
  const turn = (a2: number, b2: number, c2: number, d2: number, e2: number, f2: number) => {
    const [a, b, c, d, e, f] = now;
    now = [a * a2 + c * b2, b * a2 + d * b2, a * c2 + c * d2, b * c2 + d * d2, a * e2 + c * f2 + e, b * e2 + d * f2 + f];
  };
  const gradient = () => ({ addColorStop() {} }) as unknown as CanvasGradient;
  const ctx = {
    save: () => void kept.push([now, clipped]),
    restore: () => void ([now, clipped] = kept.pop()!),
    translate: (x: number, y: number) => turn(1, 0, 0, 1, x, y),
    rotate: (a: number) => turn(Math.cos(a), Math.sin(a), -Math.sin(a), Math.cos(a), 0, 0),
    scale: (x: number, y: number) => turn(x, 0, 0, y, 0, 0),
    beginPath: () => void (path = 0),
    closePath() {},
    moveTo: at,
    lineTo: at,
    // A curve stays within its points, and does not come at the middle one.
    quadraticCurveTo: (_x: number, _y: number, x: number, y: number) => at(x, y),
    arc: at,
    ellipse: (x: number, y: number, rx: number, ry: number) => at(x, y, Math.max(rx, ry)),
    fill: () => void ((reach = Math.max(reach, Math.min(path, clipped))), shapes++),
    stroke: () => void ((reach = Math.max(reach, Math.min(path, clipped))), shapes++),
    clip: () => void (clipped = Math.min(clipped, path)),
    createLinearGradient: gradient,
    createRadialGradient: gradient,
    globalAlpha: 1,
  } as unknown as PenContext;
  drawing.draw(new Pen(ctx, 0, 1), look);
  if (kept.length > 0) throw new Error("a part is not closed");
  return { reach, shapes };
}
