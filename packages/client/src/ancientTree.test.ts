import { expect, it } from "vitest";
import { ANCIENT_TREE_DRAWING, ANCIENT_TREE_RADIUS } from "./ancientTree";
import { measure } from "./scenery/measuringPen";

it("the ancient tree is drawn wider than its ball, within its canvas, also when it burns", () => {
  for (const look of [0, 1]) {
    const { reach } = measure(ANCIENT_TREE_DRAWING, look);
    expect(reach).toBeGreaterThan(ANCIENT_TREE_RADIUS);
    expect(reach).toBeLessThanOrEqual(ANCIENT_TREE_DRAWING.reach);
  }
});
