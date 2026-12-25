import { describe, it, expect } from "vitest";
import { STATION_TYPES } from "@prymoris/shared";
import type { Shapes } from "./npcSprites";
import { STATION_DRAWINGS } from "./stationSprites";

/** The farthest any shape of a drawing reaches from its center, and how many shapes it has. */
function measure(draw: (s: Shapes) => void) {
  let reach = 0;
  let shapes = 0;
  const at = (x: number, y: number, r = 0) => (reach = Math.max(reach, Math.hypot(x, y) + r));
  const points = (p: number[]) => {
    for (let i = 0; i < p.length; i += 2) at(p[i], p[i + 1]);
  };
  draw({
    circle: (x, y, r) => (shapes++, at(x, y, r)),
    ellipse: (x, y, rx, ry) => (shapes++, at(x, y, Math.max(rx, ry))),
    poly: (p) => (shapes++, points(p)),
    line: (p) => (shapes++, points(p)),
    translucent: () => {},
    opaque: () => {},
  });
  return { reach, shapes };
}

describe("supply and deposit objects", () => {
  it("are each a few simple shapes about as big as their circle", () => {
    for (const type of STATION_TYPES) {
      const { reach, shapes } = measure(STATION_DRAWINGS[type]);
      expect(shapes, type).toBeGreaterThanOrEqual(3);
      expect(reach, type).toBeGreaterThan(0.8);
      expect(reach, type).toBeLessThanOrEqual(1.35);
    }
  });
});
