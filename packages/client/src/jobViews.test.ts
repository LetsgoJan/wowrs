import { describe, it, expect } from "vitest";
import { GAUGE, pressureColor, sawnPoints, bubbleCircles, fishColor, gaugeX, ringInWindow } from "./jobViews";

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

describe("woodcutting", () => {
  it("the ring is green while it is within 6 units of the trunk's edge", () => {
    // The ring is at 14 after 1.2 s * (1 - 14 / 50) = 864 ms; 6 units take 144 ms.
    expect(ringInWindow(864, 14)).toBe(true);
    expect(ringInWindow(864 - 140, 14)).toBe(true);
    expect(ringInWindow(864 - 160, 14)).toBe(false);
    expect(ringInWindow(864 + 160, 14)).toBe(false);
  });
});

describe("smelting", () => {
  it("the temperature gauge runs from 0 on the left to 100 on the right", () => {
    expect(gaugeX(10, 0)).toBe(10);
    expect(gaugeX(10, 50)).toBe(10 + GAUGE.width / 2);
    expect(gaugeX(10, 120)).toBe(10 + GAUGE.width);
  });
});

describe("ice sawing", () => {
  it("the sawn part runs from the start to how far it is sawn", () => {
    const line = [{ x: 0, y: 0 }, { x: 80, y: 0 }, { x: 80, y: 80 }];
    expect(sawnPoints(line, 40)).toEqual([{ x: 0, y: 0 }, { x: 40, y: 0 }]);
    expect(sawnPoints(line, 100)).toEqual([{ x: 0, y: 0 }, { x: 80, y: 0 }, { x: 80, y: 20 }]);
  });
});

describe("brewing", () => {
  it("the pressure gauge turns from green to orange to red", () => {
    expect(pressureColor(0.2)).toBe("#51cf66");
    expect(pressureColor(0.6)).toBe("#ffa94d");
    expect(pressureColor(0.9)).toBe("#ff6b6b");
  });
});
