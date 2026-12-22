import { describe, it, expect } from "vitest";
import { BLINK_MS, SHAKE_SHOWN_MS, ShakeTracker, weakSpotLit } from "./ancientBoss";

describe("the Eldergrove Ancient on the screen", () => {
  it("shows a shake when the count of the server goes up, not when it is first seen", () => {
    const shakes = new ShakeTracker();
    expect(shakes.progress("b", 7, 1000)).toBeNull();
    expect(shakes.progress("b", 8, 2000)).toBe(0);
    expect(shakes.progress("b", 8, 2000 + SHAKE_SHOWN_MS / 2)).toBeCloseTo(0.5);
    expect(shakes.progress("b", 8, 2000 + SHAKE_SHOWN_MS)).toBeNull();
  });

  it("blinks its weak spot", () => {
    expect([0, 1, 2].map((i) => weakSpotLit(i * BLINK_MS))).toEqual([true, false, true]);
  });
});
