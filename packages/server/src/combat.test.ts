import { describe, it, expect } from "vitest";
import { BALL_RADIUS, COMBAT_CONTACT_TOLERANCE, DEFAULT_PLAYER_STATS } from "@wowrs/shared";
import { fight, touching } from "./combat";
import { testGoblin, testPlayer } from "./testBalls";

const TOUCH = 2 * BALL_RADIUS;

describe("touching", () => {
  it("is true up to touching distance plus the tolerance", () => {
    const a = testPlayer("a", 0, 0);
    expect(touching(a, testGoblin("n", TOUCH + COMBAT_CONTACT_TOLERANCE, 0))).toBe(true);
    expect(touching(a, testGoblin("n", TOUCH + COMBAT_CONTACT_TOLERANCE + 0.01, 0))).toBe(false);
  });
});

describe("fight", () => {
  it("returns the damage per ball without applying it", () => {
    const a = testPlayer("a", 500, 500); // earth vs earth: no bonus
    const n = testGoblin("n", 500 + TOUCH, 500);
    const damage = fight([a, n], 1000);
    expect(damage.get("a")).toBeCloseTo(5);
    expect(damage.get("n")).toBeCloseTo(10);
    expect(a.health).toBe(DEFAULT_PLAYER_STATS.maxHealth);
    expect(n.health).toBe(50);
  });

  it("sets inCombat and gives the player XP for its active element", () => {
    const a = testPlayer("a", 500, 500);
    const n = testGoblin("n", 500 + TOUCH, 500);
    const far = testGoblin("far", 100, 100);
    fight([a, n, far], 1000);
    expect([a.inCombat, n.inCombat, far.inCombat]).toEqual([true, true, false]);
    expect(a.elementXp.earth).toBeCloseTo(10);
    expect(n.elementXp.earth).toBe(0);
  });

  it("players do not fight players, NPCs do not fight NPCs", () => {
    const balls = [testPlayer("a", 500, 500), testPlayer("b", 500 + TOUCH, 500)];
    const npcs = [testGoblin("n", 100, 100), testGoblin("m", 100 + TOUCH, 100)];
    expect(fight([...balls, ...npcs], 1000).size).toBe(0);
  });

  it("applies the elemental bonus per target", () => {
    const a = testPlayer("a", 500, 500, "water");
    const n = testGoblin("n", 500 + TOUCH, 500); // water vs earth: +50%
    expect(fight([a, n], 1000).get("n")).toBeCloseTo(15);
  });
});
