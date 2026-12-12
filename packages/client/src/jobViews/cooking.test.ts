import { describe, it, expect } from "vitest";
import { meatColor } from "./cooking";

describe("cooking", () => {
  it("the meat turns from red to golden brown", () => {
    const at = (stage: "raw" | "golden", progress: number) => meatColor({ job: "cooking", x: 0, y: 0, stage, progress });
    expect(at("raw", 0)).toBe("rgb(200, 66, 60)");
    expect(at("raw", 0.5)).toBe("rgb(188, 87, 50)");
    expect(at("golden", 1)).toBe("rgb(176, 108, 40)");
  });
});
