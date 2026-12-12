import { describe, it, expect } from "vitest";
import { fishColor } from "./cooking";

describe("cooking", () => {
  it("the fish turns from grey to golden brown", () => {
    const at = (stage: "raw" | "golden", progress: number) => fishColor({ job: "cooking", x: 0, y: 0, stage, progress });
    expect(at("raw", 0)).toBe("rgb(158, 158, 158)");
    expect(at("raw", 0.5)).toBe("rgb(185, 159, 91)");
    expect(at("golden", 1)).toBe("rgb(212, 160, 23)");
  });
});
