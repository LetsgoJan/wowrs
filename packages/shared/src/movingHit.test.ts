import { describe, expect, it } from "vitest";
import { MAX_TICK_MOVE, movingHitTime } from "./movingHit";

/** Flies to the right from (0, 0) at 1000 units a second, during one tick of 50 ms; it touches at 10 units. */
const hit = (now: { x: number; y: number }, was?: { x: number; y: number }) => movingHitTime({ x: 0, y: 0 }, 1000, 0, 0, 50, now, was, 0, 50, 10);

describe("movingHitTime", () => {
  it("hits a ball that stands still when it touches it", () => {
    expect(hit({ x: 30, y: 0 })).toBeCloseTo(20);
    expect(hit({ x: 30, y: 0 }, { x: 30, y: 0 })).toBeCloseTo(20);
    expect(hit({ x: 30, y: 11 })).toBeNull();
    expect(hit({ x: 5, y: 0 })).toBe(0); // already touching
    expect(hit({ x: -20, y: 0 })).toBeNull(); // behind it
  });

  it("hits a ball that is in the way when it comes by, but has walked on at the end of the tick", () => {
    expect(hit({ x: 25, y: 15 })).toBeNull();
    expect(hit({ x: 25, y: 15 }, { x: 25, y: 0 })).not.toBeNull();
  });

  it("misses a ball that only comes in the way after it has passed", () => {
    expect(hit({ x: 12, y: 5 })).not.toBeNull();
    expect(hit({ x: 12, y: 5 }, { x: 12, y: 40 })).toBeNull();
  });

  it("reaches a ball that walks away later, and never one that is as fast", () => {
    expect(hit({ x: 40, y: 0 }, { x: 20, y: 0 })).toBeCloseTo(10 / 0.6);
    expect(hit({ x: 70, y: 0 }, { x: 20, y: 0 })).toBeNull();
  });

  it("does not hit a ball on the way to where it was put", () => {
    expect(hit({ x: 25, y: MAX_TICK_MOVE }, { x: 25, y: -1 })).toBeNull();
  });
});
