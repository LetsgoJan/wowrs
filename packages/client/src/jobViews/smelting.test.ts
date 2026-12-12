import { describe, it, expect } from "vitest";
import { GAUGE } from "./common";
import { gaugeX } from "./smelting";

describe("smelting", () => {
  it("the temperature gauge runs from 0 on the left to 100 on the right", () => {
    expect(gaugeX(10, 0)).toBe(10);
    expect(gaugeX(10, 50)).toBe(10 + GAUGE.width / 2);
    expect(gaugeX(10, 120)).toBe(10 + GAUGE.width);
  });
});
