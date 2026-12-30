import { describe, expect, it } from "vitest";
import { CREW_XP_PER_HOUR, XpLimit } from "./xpLimit";

describe("XpLimit", () => {
  it("gives no more than the limit in any hour, and again when the hour is over", () => {
    let now = 0;
    const limit = new XpLimit(() => now);
    let got: { at: number; xp: number }[] = [];
    for (; now < 3 * 3_600_000; now += 7000) {
      got.push({ at: now, xp: limit.take("Alice", 3000) });
      got = got.filter((g) => g.at > now - 3_600_000);
      expect(got.reduce((sum, g) => sum + g.xp, 0)).toBeLessThanOrEqual(CREW_XP_PER_HOUR);
    }
    expect(got.reduce((sum, g) => sum + g.xp, 0)).toBeGreaterThan(CREW_XP_PER_HOUR * 0.95);
  });

  it("counts every player apart, also after another name", () => {
    const limit = new XpLimit(() => 0);
    expect(limit.take("Alice", CREW_XP_PER_HOUR + 5)).toBe(CREW_XP_PER_HOUR);
    expect(limit.take("Bob", 10)).toBe(10);
    limit.rename("Alice", "Carol");
    expect(limit.take("Carol", 10)).toBe(0);
  });
});
