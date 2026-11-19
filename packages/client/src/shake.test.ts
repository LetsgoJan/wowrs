import { describe, it, expect } from "vitest";
import { SHAKE_AMPLITUDE, shakeOffset } from "./shake";

describe("shakeOffset", () => {
  it("stays within the amplitude", () => {
    for (let t = 0; t < 2000; t += 7) {
      const { x, y } = shakeOffset("npc-1", t);
      expect(Math.abs(x)).toBeLessThanOrEqual(SHAKE_AMPLITUDE);
      expect(Math.abs(y)).toBeLessThanOrEqual(SHAKE_AMPLITUDE);
    }
  });

  it("changes over time", () => {
    expect(shakeOffset("a", 0)).not.toEqual(shakeOffset("a", 50));
  });

  it("is deterministic per id and time", () => {
    expect(shakeOffset("a", 123)).toEqual(shakeOffset("a", 123));
  });

  it("differs between balls at the same time", () => {
    expect(shakeOffset("player-a", 100)).not.toEqual(shakeOffset("npc-1", 100));
  });
});
