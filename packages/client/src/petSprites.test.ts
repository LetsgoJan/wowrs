import { describe, it, expect } from "vitest";
import { ELEMENTS } from "@prymoris/shared";
import type { Shapes } from "./npcSprites";
import { PET_DRAWINGS } from "./petSprites";

/** The farthest any shape of a drawing reaches from its center, how many shapes it has, and the colors it uses. */
function measure(draw: (s: Shapes) => void) {
  let reach = 0;
  let shapes = 0;
  const colors = new Set<string>();
  const at = (x: number, y: number, r = 0) => (reach = Math.max(reach, Math.hypot(x, y) + r));
  const points = (p: number[]) => {
    for (let i = 0; i < p.length; i += 2) at(p[i], p[i + 1]);
  };
  draw({
    circle: (x, y, r, c) => (shapes++, colors.add(c), at(x, y, r)),
    ellipse: (x, y, rx, ry, c) => (shapes++, colors.add(c), at(x, y, Math.max(rx, ry))),
    poly: (p, c) => (shapes++, colors.add(c), points(p)),
    line: (p, _w, c) => (shapes++, colors.add(c), points(p)),
    translucent: () => {},
    opaque: () => {},
  });
  return { reach, shapes, colors };
}

describe("pets", () => {
  it("every element has a pet of a few simple shapes, about as big as its circle", () => {
    for (const element of ELEMENTS) {
      const { reach, shapes, colors } = measure(PET_DRAWINGS[element]);
      expect(shapes, element).toBeGreaterThanOrEqual(4);
      expect(colors.size, element).toBeGreaterThanOrEqual(2);
      expect(reach, element).toBeGreaterThan(0.9);
      expect(reach, element).toBeLessThanOrEqual(1.6);
    }
  });
});
