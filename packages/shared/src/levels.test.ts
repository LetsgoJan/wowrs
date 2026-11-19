import { describe, it, expect } from "vitest";
import {
  levelForXp,
  levelProgress,
  xpForLevel,
  MAX_LEVEL,
} from "./index";

describe("levels (RuneScape XP formula)", () => {
  it.each([
    [1, 0],
    [2, 83],
    [3, 174],
    [10, 1154],
    [50, 101333],
    [92, 6517253],
    [99, 13034431],
  ])("level %i needs %i XP", (level, xp) => {
    expect(xpForLevel(level)).toBe(xp);
  });

  it("rejects levels outside 1..99", () => {
    expect(() => xpForLevel(0)).toThrow(RangeError);
    expect(() => xpForLevel(100)).toThrow(RangeError);
    expect(() => xpForLevel(1.5)).toThrow(RangeError);
  });

  it("gives the level for an amount of XP", () => {
    expect(levelForXp(0)).toBe(1);
    expect(levelForXp(82.99)).toBe(1);
    expect(levelForXp(83)).toBe(2);
    expect(levelForXp(1153)).toBe(9);
    expect(levelForXp(1154)).toBe(10);
  });

  it("is capped at level 99, XP above that does not raise the level", () => {
    expect(MAX_LEVEL).toBe(99);
    expect(levelForXp(13034431)).toBe(99);
    expect(levelForXp(200_000_000)).toBe(99);
  });

  it("levelForXp and xpForLevel agree for every level", () => {
    for (let level = 1; level <= MAX_LEVEL; level++) {
      expect(levelForXp(xpForLevel(level))).toBe(level);
      if (level > 1) expect(levelForXp(xpForLevel(level) - 1)).toBe(level - 1);
    }
  });
});

describe("levelProgress", () => {
  it("measures progress from the start of the current level", () => {
    // 120 XP: level 2 starts at 83, level 3 at 174
    expect(levelProgress(120)).toEqual({ level: 2, current: 37, needed: 91, fraction: 37 / 91 });
  });

  it("starts at 0 at level 1", () => {
    expect(levelProgress(0)).toEqual({ level: 1, current: 0, needed: 83, fraction: 0 });
  });

  it("is full at level 99", () => {
    expect(levelProgress(13_034_431)).toMatchObject({ level: 99, needed: 0, fraction: 1 });
    expect(levelProgress(20_000_000)).toMatchObject({ level: 99, fraction: 1 });
  });
});
