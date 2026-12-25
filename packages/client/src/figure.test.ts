import { describe, it, expect } from "vitest";
import { BALL_RADIUS } from "@prymoris/shared";
import { DEFAULT_FACING, FacingTracker, HAND_RADIUS, handPositions, mixColors } from "./figure";

describe("mixColors", () => {
  it("goes from one color to the other", () => {
    expect(mixColors("#102030", "#ffffff", 0)).toBe("rgb(16, 32, 48)");
    expect(mixColors("#000000", "#ffffff", 0.5)).toBe("rgb(128, 128, 128)");
    expect(mixColors("#102030", "#ffffff", 1)).toBe("rgb(255, 255, 255)");
  });
});

describe("FacingTracker", () => {
  it("faces down before the player has moved", () => {
    expect(new FacingTracker().update("a", 100, 100)).toBe(DEFAULT_FACING);
  });

  it("faces the direction of the last move", () => {
    const f = new FacingTracker();
    f.update("a", 100, 100);
    expect(f.update("a", 105, 100)).toBeCloseTo(0); // right
    expect(f.update("a", 105, 95)).toBeCloseTo(-Math.PI / 2); // up
    expect(f.update("a", 100, 95)).toBeCloseTo(Math.PI); // left
  });

  it("keeps facing the same way while standing still or barely moving", () => {
    const f = new FacingTracker();
    f.update("a", 0, 0);
    f.update("a", 5, 0);
    expect(f.update("a", 5, 0)).toBeCloseTo(0);
    expect(f.update("a", 5, 0.2)).toBeCloseTo(0);
  });

  it("tracks players separately and forgets players that are gone", () => {
    const f = new FacingTracker();
    f.update("a", 0, 0);
    f.update("b", 0, 0);
    f.update("a", 5, 0);
    expect(f.update("b", 0, 0)).toBe(DEFAULT_FACING);
    f.keepOnly(["b"]);
    expect(f.update("a", 50, 50)).toBe(DEFAULT_FACING); // starts over
  });
});

describe("handPositions", () => {
  it("puts the hands in front of the figure, one on each side", () => {
    const [left, right] = handPositions(0); // facing right
    expect(left.x).toBeGreaterThan(0);
    expect(right.x).toBeGreaterThan(0);
    expect(Math.sign(left.y)).toBe(-Math.sign(right.y));
  });

  it("turns with the figure and stays within about the size of a ball", () => {
    for (const angle of [0, 1, 2, 3, -2]) {
      const hands = handPositions(angle);
      for (const h of hands) {
        expect(Math.hypot(h.x, h.y) + HAND_RADIUS).toBeLessThanOrEqual(BALL_RADIUS * 1.25);
        // In front: the hand lies on the facing side of the center.
        expect(h.x * Math.cos(angle) + h.y * Math.sin(angle)).toBeGreaterThan(0);
      }
    }
  });
});
