import { describe, it, expect } from "vitest";
import type { JobView } from "@prymoris/shared";
import { restartsClock } from "./common";
import { ringInWindow } from "./woodcutting";

describe("woodcutting", () => {
  it("the ring is green while it is within 6 units of the trunk's edge", () => {
    // The ring is at 14 after 1.2 s * (1 - 14 / 50) = 864 ms; 6 units take 144 ms.
    expect(ringInWindow(864, 14)).toBe(true);
    expect(ringInWindow(864 - 140, 14)).toBe(true);
    expect(ringInWindow(864 - 160, 14)).toBe(false);
    expect(ringInWindow(864 + 160, 14)).toBe(false);
  });

  it("the ring starts again at another tree and with every press of E", () => {
    const tree = (x: number, swings: number): JobView => ({ job: "woodcutting", x, y: 1, radius: 14, chops: 0, swings });
    expect([restartsClock(null, tree(1, 0)), restartsClock(tree(1, 0), tree(2, 0)), restartsClock(tree(1, 0), tree(1, 1))]).toEqual([true, true, true]);
    expect(restartsClock(tree(1, 1), tree(1, 1))).toBe(false);
  });
});
