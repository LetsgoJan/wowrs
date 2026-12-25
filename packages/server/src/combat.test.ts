import { describe, it, expect } from "vitest";
import { BALL_RADIUS, COMBAT_CONTACT_TOLERANCE } from "@prymoris/shared";
import { addPoisonStack, burnDamage, hitEffects, poisonDamage, thaw, touching } from "./combat";
import { createBall } from "./ball";
import { createNpcBrain } from "./npcBehaviour";
import { testGoblin, testNpcType, testPlayer } from "./testBalls";

const TOUCH = 2 * BALL_RADIUS;

describe("touching", () => {
  it("is true up to touching distance plus the tolerance", () => {
    const a = testPlayer("a", 0, 0);
    expect(touching(a, testGoblin("n", TOUCH + COMBAT_CONTACT_TOLERANCE, 0))).toBe(true);
    expect(touching(a, testGoblin("n", TOUCH + COMBAT_CONTACT_TOLERANCE + 0.01, 0))).toBe(false);
  });

  it("uses the radius of each ball", () => {
    const a = testPlayer("a", 0, 0);
    const big = { ...testGoblin("n", BALL_RADIUS + 25 + COMBAT_CONTACT_TOLERANCE, 0), radius: 25 };
    expect(touching(a, big)).toBe(true);
    expect(touching(a, { ...big, x: big.x + 0.01 })).toBe(false);
  });
});

describe("hitEffects", () => {
  const npcOf = (type: ReturnType<typeof testNpcType>) => {
    const n = createBall("n", type.name, 500, 500, "earth", true, type.stats);
    n.brain = createNpcBrain(type, 500, 500);
    return n;
  };

  it("Lava Gollum: a hit burns for 4 seconds; a new hit restarts it and does not stack", () => {
    const a = testPlayer("a", 500, 500);
    const n = npcOf(testNpcType("Lava Gollum", 500, 70, { burn: { damagePerSecond: 5, durationMs: 4000 } }));
    hitEffects(n, a, 70);
    burnDamage([a], 3000);
    hitEffects(n, a, 70);
    expect(a.burn).toEqual({ damagePerSecond: 5, msLeft: 4000 });
    let burned = 0;
    for (let t = 0; t < 6000; t += 50) burned += burnDamage([a], 50).get("a") ?? 0;
    expect(burned).toBeCloseTo(20);
    expect(a.burn).toBeUndefined();
  });

  it("Yeti: a hit freezes for 1.5 seconds", () => {
    const a = testPlayer("a", 500, 500);
    hitEffects(npcOf(testNpcType("Yeti", 700, 80)), a, 80);
    expect(a.frozenMs).toBe(1500);
  });

  it("life steal heals by a part of the damage dealt, up to the max health", () => {
    const a = testPlayer("a", 500, 500);
    const n = npcOf(testNpcType("Water Spirit", 250, 45, { lifeStealPercent: 50 }));
    n.health = 100;
    hitEffects(n, a, 45);
    expect(n.health).toBeCloseTo(122.5);
    n.health = n.maxHealth - 1;
    hitEffects(n, a, 45);
    expect(n.health).toBe(n.maxHealth);
  });
});

describe("poison (Swamp Toads)", () => {
  it("stacks up to 5; a new stack then replaces the one closest to running out", () => {
    const a = testPlayer("a", 0, 0);
    const poison = { damagePerSecond: 2, durationMs: 5000, maxStacks: 5 };
    for (let i = 0; i < 5; i++) addPoisonStack(a, poison);
    a.poison![2].msLeft = 100;
    addPoisonStack(a, poison);
    expect(a.poison).toHaveLength(5);
    expect(a.poison!.every((s) => s.msLeft === 5000)).toBe(true);
  });

  it("every stack deals 2 per second for 5 seconds, also after the fight", () => {
    const a = testPlayer("a", 0, 0);
    const poison = { damagePerSecond: 2, durationMs: 5000, maxStacks: 5 };
    addPoisonStack(a, poison);
    addPoisonStack(a, poison);
    expect(poisonDamage([a], 1000).get("a")).toBeCloseTo(4);
    let total = 4;
    for (let t = 1000; t < 7000; t += 50) total += poisonDamage([a], 50).get("a") ?? 0;
    expect(total).toBeCloseTo(20);
    expect(a.poison).toBeUndefined();
  });
});

describe("freezing", () => {
  it("thaw: a 1000 ms freeze makes a ball frozen for the next 1000 ms of ticks", () => {
    const a = testPlayer("a", 0, 0);
    const b = testPlayer("b", 0, 0);
    a.frozenMs = 1000;
    let frozenTicks = 0;
    for (let i = 0; i < 40; i++) {
      const frozen = thaw([a, b], 50);
      expect(frozen.has("b")).toBe(false);
      if (frozen.has("a")) frozenTicks++;
    }
    expect(frozenTicks).toBe(20);
    expect(a.frozenMs).toBeUndefined();
  });
});
