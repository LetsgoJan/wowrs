import { describe, it, expect } from "vitest";
import { bubbleCircles, fishColor } from "./jobViews";

describe("bubble spots", () => {
  it("are a few small bubbles close around the spot that grow and pop in turn", () => {
    const a = bubbleCircles(100, 50, 1, 0);
    const b = bubbleCircles(100, 50, 1, 450);
    expect(a).toHaveLength(5);
    for (const c of a) expect(Math.hypot(c.x - 100, c.y - 50)).toBeLessThanOrEqual(10);
    expect(a.map((c) => c.r)).not.toEqual(b.map((c) => c.r));
    for (const c of [...a, ...b]) expect(c.r).toBeGreaterThanOrEqual(1);
  });
});

describe("cooking", () => {
  it("the fish turns from grey to golden brown", () => {
    const at = (stage: "raw" | "golden", progress: number) => fishColor({ job: "cooking", x: 0, y: 0, stage, progress });
    expect(at("raw", 0)).toBe("rgb(158, 158, 158)");
    expect(at("raw", 0.5)).toBe("rgb(185, 159, 91)");
    expect(at("golden", 1)).toBe("rgb(212, 160, 23)");
  });
});
