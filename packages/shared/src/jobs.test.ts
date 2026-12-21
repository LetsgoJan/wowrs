import { describe, it, expect } from "vitest";
import { JOBS, JOB_IDS, jobBlocker } from "./jobs";
import { ELEMENTS } from "./elements";

describe("jobs", () => {
  it("has one job per element, with a required level from 5 to 10", () => {
    expect(new Set(JOB_IDS.map((j) => JOBS[j].element))).toEqual(new Set(ELEMENTS));
    for (const j of JOB_IDS) {
      expect(JOBS[j].requiredLevel).toBeGreaterThanOrEqual(5);
      expect(JOBS[j].requiredLevel).toBeLessThanOrEqual(10);
    }
  });

  it("gives the XP of the design, and coins worth 20% of it", () => {
    const xp = Object.fromEntries(JOB_IDS.map((j) => [j, JOBS[j].xp]));
    expect(xp).toEqual({ fishing: 224, woodcutting: 182, mining: 240, smelting: 192, cooking: 204, iceSawing: 288, brewing: 456 });
    const coins = Object.fromEntries(JOB_IDS.map((j) => [j, JOBS[j].coins]));
    expect(coins).toEqual({ fishing: 45, woodcutting: 36, mining: 48, smelting: 38, cooking: 41, iceSawing: 58, brewing: 91 });
    for (const j of JOB_IDS) expect(JOBS[j].coins).toBe(Math.round(0.2 * JOBS[j].xp));
  });

  it("needs the job's element active and the required level in it", () => {
    expect(jobBlocker("fishing", "water", 5)).toBeNull();
    expect(jobBlocker("fishing", "water", 4)).toBe("You need Water level 5 to fish.");
    expect(jobBlocker("fishing", "fire", 30)).toBe("You need Water to fish. Change your element at the Wizard.");
    expect(jobBlocker("fishing", "fire", 1)).toBe("You need Water level 5 to fish. Change your element at the Wizard.");
    expect(jobBlocker("iceSawing", "water", 9)).toBe("You need Ice to saw ice. Change your element at the Wizard.");
  });
});
