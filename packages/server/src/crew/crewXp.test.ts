import { CREW_JOBS } from "@prymoris/shared";
import { describe, expect, it } from "vitest";
import { playCrew } from "./testCrew";

describe("the XP of crew jobs", () => {
  it.each(CREW_JOBS)("%s: the lazy way gives less than half of an old job, and doing it well gives much more", (kind) => {
    const [good, lazy] = (["good", "lazy"] as const).map((skill) => playCrew(kind, skill, 3, 1).xpPerHour);
    expect(lazy).toBeLessThan(40_000);
    expect(good).toBeGreaterThan(lazy * 3);
  });

  it.each(CREW_JOBS)("%s: goes on with three and four players", (kind) => {
    for (const players of [3, 4]) expect(playCrew(kind, "good", 0.3, 1, players).tempo).toBeGreaterThanOrEqual(1);
  });
});
