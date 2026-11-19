import { describe, it, expect } from "vitest";
import { debugLevelChange } from "./input";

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
