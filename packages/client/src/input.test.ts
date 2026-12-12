import { describe, it, expect } from "vitest";
import { debugLevelChange, isTypingTarget } from "./input";

describe("debugLevelChange", () => {
  it("+ (and = on the same key) is one level up, - is one level down", () => {
    expect(debugLevelChange("+")).toBe(1);
    expect(debugLevelChange("=")).toBe(1);
    expect(debugLevelChange("-")).toBe(-1);
  });

  it("other keys do nothing", () => {
    expect(debugLevelChange("u")).toBeNull();
    expect(debugLevelChange("1")).toBeNull();
  });
});

describe("typing in a text field", () => {
  it("keys going to an input, textarea or button are not for the game", () => {
    expect(isTypingTarget({ tagName: "BUTTON" })).toBe(true);
    expect(isTypingTarget({ tagName: "INPUT" })).toBe(true);
    expect(isTypingTarget({ tagName: "TEXTAREA" })).toBe(true);
    expect(isTypingTarget({ tagName: "CANVAS" })).toBe(false);
    expect(isTypingTarget({ tagName: "BODY" })).toBe(false);
    expect(isTypingTarget(null)).toBe(false);
  });
});
