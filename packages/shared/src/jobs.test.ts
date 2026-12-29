import { describe, it, expect } from "vitest";
import { JOBS, JOB_IDS, jobBlocker } from "./jobs";
import { ELEMENTS } from "./elements";

describe("jobs", () => {
  it("has one job per element", () => {
    expect(new Set(JOB_IDS.map((j) => JOBS[j].element))).toEqual(new Set(ELEMENTS));
  });

  it("gives the XP and coins of the design", () => {
    const xp = Object.fromEntries(JOB_IDS.map((j) => [j, JOBS[j].xp]));
    expect(xp).toEqual({ fishing: 179, woodcutting: 172, mining: 192, smelting: 154, cooking: 163, iceSawing: 230, brewing: 365 });
    const coins = Object.fromEntries(JOB_IDS.map((j) => [j, JOBS[j].coins]));
    expect(coins).toEqual({ fishing: 23, woodcutting: 21, mining: 24, smelting: 19, cooking: 21, iceSawing: 29, brewing: 46 });
  });

  it("needs only the job's element active", () => {
    expect(jobBlocker("fishing", "water")).toBeNull();
    expect(jobBlocker("fishing", "fire")).toBe("You need Water to fish. Change your element at the Wizard.");
    expect(jobBlocker("iceSawing", "water")).toBe("You need Ice to saw ice. Change your element at the Wizard.");
  });
});
