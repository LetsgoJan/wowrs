import { expect, it } from "vitest";
import { LANDMARK_TYPES, MARKET_STALL_LOOKS } from "@prymoris/shared";
import { measure } from "./scenery/measuringPen";
import { LANDMARK_DRAWINGS } from "./scenery/town";

it("every landmark is drawn within its canvas, and at least as big as its circle", () => {
  for (const type of LANDMARK_TYPES) {
    const drawing = LANDMARK_DRAWINGS[type];
    for (let look = 0; look < (type === "marketStall" ? MARKET_STALL_LOOKS : 1); look++) {
      const { reach } = measure(drawing, look);
      expect(reach, type).toBeGreaterThan(drawing.radius * 0.9);
      expect(reach, type).toBeLessThanOrEqual(drawing.reach);
    }
  }
});
