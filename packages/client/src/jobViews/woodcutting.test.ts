import { describe, it, expect } from "vitest";
import { ringInWindow } from "./woodcutting";

describe("woodcutting", () => {
  it("the ring is green while it is within 6 units of the trunk's edge", () => {
    // The ring is at 14 after 1.2 s * (1 - 14 / 50) = 864 ms; 6 units take 144 ms.
    expect(ringInWindow(864, 14)).toBe(true);
    expect(ringInWindow(864 - 140, 14)).toBe(true);
    expect(ringInWindow(864 - 160, 14)).toBe(false);
    expect(ringInWindow(864 + 160, 14)).toBe(false);
  });
});
