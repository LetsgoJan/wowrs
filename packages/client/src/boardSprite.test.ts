import { it, expect } from "vitest";
import { boardDrawing, bossBoardDrawing, newsBoardDrawing } from "./boardSprite";

it.each([["dev", boardDrawing], ["news", newsBoardDrawing], ["boss", bossBoardDrawing]])("the %s board is drawn about as big as its circle", (_, drawing) => {
  let reach = 0;
  const at = (x: number, y: number, r = 0) => (reach = Math.max(reach, Math.hypot(x, y) + r));
  const points = (p: number[]) => {
    for (let i = 0; i < p.length; i += 2) at(p[i], p[i + 1]);
  };
  drawing({
    circle: (x, y, r) => at(x, y, r),
    ellipse: (x, y, rx, ry) => at(x, y, Math.max(rx, ry)),
    poly: points,
    line: points,
    translucent: () => {},
    opaque: () => {},
  });
  expect(reach).toBeGreaterThan(0.8);
  expect(reach).toBeLessThanOrEqual(1.4);
});
