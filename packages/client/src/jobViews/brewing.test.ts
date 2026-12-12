import { describe, it, expect } from "vitest";
import { pressureColor } from "./brewing";

describe("brewing", () => {
  it("the pressure gauge turns from green to orange to red", () => {
    expect(pressureColor(0.2)).toBe("#51cf66");
    expect(pressureColor(0.6)).toBe("#ffa94d");
    expect(pressureColor(0.9)).toBe("#ff6b6b");
  });
});
