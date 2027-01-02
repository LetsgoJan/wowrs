import { DRAWINGS } from "../../../packages/client/src/scenery/drawings";
import { Pen } from "../../../packages/client/src/scenery/pen";
import type { Ctx } from "../shorts/draw";

/** The ship of the pirates comes apart into the shapes that it is drawn with. */

type Shape = (...args: unknown[]) => unknown;
/** The shapes of the pen with their place in the first two numbers, and those with a list of points. */
const AT_PLACE = ["disc", "oval", "ball", "box", "horn"] as const;
const OF_POINTS = ["poly", "smooth", "rod", "line"] as const;

export function shipApart(ctx: Ctx, x: number, y: number, scale: number, apart: number): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  const pen = new Pen(ctx, 0, scale);
  const own = pen as unknown as Record<string, Shape>;
  let inside = false;
  let big = 0;
  const wrap = (name: string, middle: (args: unknown[]) => { x: number; y: number; reach: number }) => {
    const draw = own[name].bind(pen);
    own[name] = (...args) => {
      if (inside) return draw(...args);
      const m = middle(args);
      // Big shapes lie over each other: they go up and down. Small ones fly out from the middle.
      let [dx, dy] = [m.x * 0.55, m.y * 1.5];
      if (m.reach > 60) {
        const way = [0, -58, 58, -96, 96, -30, 30][big++ % 7];
        [dx, dy] = [0, way];
      }
      inside = true;
      ctx.save();
      ctx.translate(dx * apart, dy * apart);
      if (name === "line") ctx.globalAlpha *= 1 - apart * 0.9;
      draw(...args);
      ctx.restore();
      inside = false;
      return pen;
    };
  };
  for (const name of AT_PLACE) wrap(name, ([px, py, a]) => ({ x: px as number, y: py as number, reach: name === "box" ? (a as number) / 2 : 10 }));
  for (const name of OF_POINTS) wrap(name, ([points]) => {
    const list = points as number[];
    const xs = list.filter((_, i) => i % 2 === 0);
    const ys = list.filter((_, i) => i % 2 === 1);
    const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
    return { x: (x0 + x1) / 2, y: (y0 + y1) / 2, reach: Math.max(x1 - x0, y1 - y0) / 2 };
  });
  // A cannon is a part of its own: it flies out whole.
  const part = pen.part.bind(pen);
  pen.part = (px, py, angle, size, draw) => part(px * (1 + 0.55 * apart), py * (1 + 2.6 * apart), angle, size, draw);
  DRAWINGS.pirateShip.draw(pen, 0);
  ctx.restore();
}
