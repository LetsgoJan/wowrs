import { describe, expect, it } from "vitest";
import { MAPS, SCENERY_TYPES, mapScenery, sceneryShape } from "@prymoris/shared";
import { DRAWINGS } from "./scenery/drawings";
import { measure } from "./scenery/measuringPen";

const all = [...mapScenery(MAPS.town), ...mapScenery(MAPS.frelyord)];
/** Every look of every type that is on a map. */
const looks = [...new Map(all.map((o) => [`${o.type} ${o.look}`, o])).values()];

describe("the drawings of the scenery", () => {
  it("there is one for every type, that draws something", () => {
    for (const type of SCENERY_TYPES) expect(DRAWINGS[type], type).toBeDefined();
    for (const { type, look } of looks) if (type !== "smoke") expect(measure(DRAWINGS[type], look).shapes, `${type} ${look}`).toBeGreaterThan(1);
  });

  it("stay within their canvas, which is not much too big", () => {
    for (const { type, look } of looks) {
      if (type === "smoke") continue;
      const { reach } = measure(DRAWINGS[type], look);
      expect(reach, `${type} ${look}`).toBeLessThanOrEqual(DRAWINGS[type].reach * 1.02);
      expect(reach, `${type} ${look}`).toBeGreaterThan(DRAWINGS[type].reach * 0.3);
    }
  });

  it("nobody bumps into something that is not drawn there", () => {
    for (const { type, look } of looks) {
      const shape = sceneryShape({ type, look, x: 0, y: 0, angle: 0, scale: 1 });
      const { reach } = measure(DRAWINGS[type], look);
      for (const c of shape) expect(Math.hypot(c.x, c.y) + c.radius, `${type} ${look}`).toBeLessThanOrEqual(reach + 6);
    }
  });
});
