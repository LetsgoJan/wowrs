import { describe, it, expect } from "vitest";
import { ELEMENTS, MARKERS } from "@prymoris/shared";
import { ALTAR_ELEMENTS, ELEMENT_SYMBOLS } from "./altars";
import type { Shapes } from "./npcSprites";

/** The points a symbol covers (shape edges and line points), and how many shapes it has. */
function record(element: (typeof ELEMENTS)[number]) {
  const points: { x: number; y: number }[] = [];
  let shapes = 0;
  const round = (x: number, y: number, r: number) => {
    shapes++;
    points.push({ x: x - r, y }, { x: x + r, y }, { x, y: y - r }, { x, y: y + r });
  };
  const s: Shapes = {
    circle: round,
    ellipse: (x, y, rx, ry) => round(x, y, Math.max(rx, ry)),
    poly(p) {
      shapes++;
      for (let i = 0; i < p.length; i += 2) points.push({ x: p[i], y: p[i + 1] });
    },
    line(p, width) {
      shapes++;
      for (let i = 0; i < p.length; i += 2) points.push({ x: p[i] + Math.sign(p[i]) * width / 2, y: p[i + 1] });
    },
    translucent() {},
    opaque() {},
  };
  ELEMENT_SYMBOLS[element](s);
  return { points, shapes };
}

describe("ALTAR_ELEMENTS", () => {
  it("gives every altar its element", () => {
    const altars = MARKERS.filter((m) => m.endsWith("Altar"));
    expect(altars.sort()).toEqual(["airAltar", "earthAltar", "fireAltar", "iceAltar", "lavaAltar", "natureAltar", "waterAltar"]);
    for (const a of altars) expect(ALTAR_ELEMENTS[a]).toBe(a.replace("Altar", ""));
  });
});

describe("ELEMENT_SYMBOLS", () => {
  it("draws a simple symbol for every element that fits on the stone", () => {
    for (const e of ELEMENTS) {
      const { points, shapes } = record(e);
      expect(shapes, e).toBeGreaterThanOrEqual(1);
      expect(shapes, e).toBeLessThanOrEqual(25);
      for (const p of points) expect(Math.hypot(p.x, p.y), e).toBeLessThanOrEqual(1.05);
    }
  });
});
