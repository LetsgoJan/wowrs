import { describe, it, expect } from "vitest";
import type { JobView } from "@prymoris/shared";
import { restartsClock } from "./common";
import { ringInWindow } from "./woodcutting";

describe("woodcutting", () => {
  it("the ring is green while it is within 6 units of the trunk's edge", () => {
    // The ring is at 14 after 0.9 s * (1 - 14 / 50) = 648 ms; 6 units take 108 ms.
    expect(ringInWindow(648, 14)).toBe(true);
    expect(ringInWindow(648 - 100, 14)).toBe(true);
    expect(ringInWindow(648 - 120, 14)).toBe(false);
    expect(ringInWindow(648 + 120, 14)).toBe(false);
    // Not there yet, or gone.
    expect([ringInWindow(-1, 14), ringInWindow(901, 14)]).toEqual([false, false]);
  });

  it("the clock starts again at another tree and with every new ring", () => {
    const tree = (x: number, ring: number): JobView => ({ job: "woodcutting", x, y: 1, radius: 14, chops: 0, ring, waitMs: 0 });
    expect([restartsClock(null, tree(1, 0)), restartsClock(tree(1, 0), tree(2, 0)), restartsClock(tree(1, 0), tree(1, 1))]).toEqual([true, true, true]);
    expect(restartsClock(tree(1, 1), tree(1, 1))).toBe(false);
  });
});
