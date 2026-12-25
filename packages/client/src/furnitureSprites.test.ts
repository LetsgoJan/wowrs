import { it, expect } from "vitest";
import { INTERIOR_IDS, INTERIORS, mapFurniture } from "@prymoris/shared";
import { FURNITURE_DRAWINGS } from "./furnitureSprites";

it("every piece of furniture is drawn on its own tiles (a little over them at most)", () => {
  for (const id of INTERIOR_IDS) {
    for (const f of mapFurniture(INTERIORS[id].map)) {
      const box = { x0: Infinity, y0: Infinity, x1: -Infinity, y1: -Infinity };
      const at = (x: number, y: number, r = 0) => {
        box.x0 = Math.min(box.x0, x - r);
        box.y0 = Math.min(box.y0, y - r);
        box.x1 = Math.max(box.x1, x + r);
        box.y1 = Math.max(box.y1, y + r);
      };
      const points = (p: number[]) => {
        for (let i = 0; i < p.length; i += 2) at(p[i], p[i + 1]);
      };
      FURNITURE_DRAWINGS[f.type](
        { circle: at, ellipse: (x, y, rx, ry) => at(x, y, Math.max(rx, ry)), poly: points, line: points, translucent: () => {}, opaque: () => {} },
        f.width,
        f.height,
      );
      const what = `${id}: ${f.type}`;
      expect(box.x0, what).toBeGreaterThanOrEqual(-0.5);
      expect(box.y0, what).toBeGreaterThanOrEqual(-0.5);
      expect(box.x1, what).toBeLessThanOrEqual(f.width + 0.5);
      expect(box.y1, what).toBeLessThanOrEqual(f.height + 0.5);
      // It fills most of its tiles.
      expect(box.x1 - box.x0, what).toBeGreaterThanOrEqual(f.width * 0.6);
      expect(box.y1 - box.y0, what).toBeGreaterThanOrEqual(f.height * 0.6);
    }
  }
});
