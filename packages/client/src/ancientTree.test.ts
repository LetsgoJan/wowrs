import { describe, it, expect } from "vitest";
import { ANCIENT_TREE_RADIUS, ANCIENT_TREE_TUFTS } from "./ancientTree";

describe("the ancient tree", () => {
  it("covers the ball it is, without holes", () => {
    const ball = ANCIENT_TREE_RADIUS / 1.1;
    for (let y = -90; y <= 90; y += 5) {
      for (let x = -90; x <= 90; x += 5) {
        if (Math.hypot(x, y) > ball - 3) continue;
        expect([x, y, ANCIENT_TREE_TUFTS.some((t) => Math.hypot(t.x - x, t.y - y) <= t.radius)]).toEqual([x, y, true]);
      }
    }
  });

  it("stays within its radius", () => {
    for (const t of ANCIENT_TREE_TUFTS) expect(Math.hypot(t.x, t.y) + t.radius).toBeLessThanOrEqual(ANCIENT_TREE_RADIUS);
  });
});
