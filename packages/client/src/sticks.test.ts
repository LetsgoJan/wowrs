import { describe, expect, it } from "vitest";
import { STICK_RADIUS, Stick, keysTowards } from "./sticks";

const held = (angle: number | null) => Object.entries(keysTowards(angle)).filter(([, on]) => on).map(([key]) => key).sort().join(" ");

describe("a stick", () => {
  it("does nothing close to its middle, and then points where the finger is", () => {
    const stick = new Stick(1, { x: 100, y: 100 });
    stick.move({ x: 105, y: 100 });
    expect([stick.angle(), stick.pushed]).toEqual([null, false]);
    stick.move({ x: 100, y: 130 });
    expect(stick.angle()).toBeCloseTo(Math.PI / 2);
    stick.move({ x: 100, y: 100 });
    expect([stick.angle(), stick.pushed]).toEqual([null, true]);
  });

  it("keeps its knob inside", () => {
    const stick = new Stick(1, { x: 100, y: 100 });
    stick.move({ x: 120, y: 100 });
    expect(stick.knob()).toEqual({ x: 120, y: 100 });
    stick.move({ x: 400, y: 100 });
    expect(stick.knob()).toEqual({ x: 100 + STICK_RADIUS, y: 100 });
  });

  it("walks in the closest of eight directions", () => {
    const eighths = [-4, -3, -2, -1, 0, 1, 2, 3, 4].map((n) => held((n * Math.PI) / 4));
    expect(eighths).toEqual(["left", "left up", "up", "right up", "right", "down right", "down", "down left", "left"]);
    expect([held(0.3), held(0.5), held(null)]).toEqual(["right", "down right", ""]);
  });
});
