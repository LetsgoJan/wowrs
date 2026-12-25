import { it, expect } from "vitest";
import { LANDMARK_TYPES } from "@prymoris/shared";
import { LANDMARK_DRAWINGS } from "./landmarkSprites";

it("every landmark is drawn about as big as its circle", () => {
  for (const type of LANDMARK_TYPES) {
    let reach = 0;
    const at = (x: number, y: number, r = 0) => (reach = Math.max(reach, Math.hypot(x, y) + r));
    const points = (p: number[]) => {
      for (let i = 0; i < p.length; i += 2) at(p[i], p[i + 1]);
    };
    LANDMARK_DRAWINGS[type]({
      circle: (x, y, r) => at(x, y, r),
      ellipse: (x, y, rx, ry) => at(x, y, Math.max(rx, ry)),
      poly: points,
      line: points,
      translucent: () => {},
      opaque: () => {},
    });
    expect(reach, type).toBeGreaterThan(0.9);
    expect(reach, type).toBeLessThanOrEqual(1.6);
  }
});
