import { describe, it, expect } from "vitest";
import { STONE_CARVINGS } from "@wowrs/shared";
import { CARVING_LINES } from "./questPlaces";

describe("the carvings in the stone circle", () => {
  it("are all different lines that fit on their stone", () => {
    expect(new Set(STONE_CARVINGS.map((c) => JSON.stringify(CARVING_LINES[c]))).size).toBe(9);
    for (const line of Object.values(CARVING_LINES).flat()) {
      expect(line.length % 2).toBe(0);
      for (const n of line) expect(Math.abs(n)).toBeLessThanOrEqual(1);
    }
  });
});
