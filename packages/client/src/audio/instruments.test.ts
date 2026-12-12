import { describe, it, expect } from "vitest";
import { pluck } from "./instruments";

const RATE = 44_100;

/** A fixed row of "random" numbers. */
function fixedRandom() {
  let seed = 1;
  return () => {
    seed = (seed * 16_807) % 2_147_483_647;
    return seed / 2_147_483_647;
  };
}

function loudness(samples: Float32Array, from: number, to: number): number {
  const part = samples.subarray(Math.round(from * RATE), Math.round(to * RATE));
  return Math.sqrt(part.reduce((sum, v) => sum + v * v, 0) / part.length);
}

describe("a plucked string", () => {
  it("sounds nearly as high as asked, and tells exactly how high", () => {
    for (const freq of [98, 147, 294, 440]) {
      const string = pluck(freq, RATE, 1, fixedRandom());
      expect(Math.abs(1200 * Math.log2(string.freq / freq))).toBeLessThan(15); // cents
    }
  });

  it("dies out, never louder than 1, and ends in silence", () => {
    const { samples } = pluck(220, RATE, 3, fixedRandom());
    expect(samples.every((v) => Math.abs(v) <= 1)).toBe(true);
    expect(loudness(samples, 0, 0.1)).toBeGreaterThan(0.1);
    expect(loudness(samples, 1, 1.1)).toBeLessThan(loudness(samples, 0, 0.1) * 0.6);
    expect(samples[samples.length - 1]).toBeCloseTo(0);
  });
});
