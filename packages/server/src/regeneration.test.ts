import { describe, it, expect } from "vitest";
import { DEFAULT_PLAYER_STATS, NPC_TYPES, REGEN_DELAY_MS, regenPerSecond } from "@wowrs/shared";
import { createBall } from "./ball";
import { createNpcBrain } from "./npcBehaviour";
import { regenerate } from "./regeneration";
import { openMap, testPlayer } from "./testBalls";

const FULL = DEFAULT_PLAYER_STATS.maxHealth;
const REGEN = regenPerSecond(DEFAULT_PLAYER_STATS);

function damaged(health: number) {
  const p = testPlayer("a", 0, 0);
  p.health = health;
  p.msSinceDamage = 0;
  return p;
}

describe("regenerate", () => {
  it("does nothing during the delay", () => {
    const p = damaged(50);
    regenerate(p, REGEN_DELAY_MS);
    expect(p.health).toBe(50);
    expect(p.msSinceDamage).toBe(REGEN_DELAY_MS);
  });

  it("only counts the part of the tick after the delay", () => {
    const p = damaged(50);
    regenerate(p, REGEN_DELAY_MS + 1000);
    expect(p.health).toBeCloseTo(50 + REGEN); // 5% of max health per second
  });

  it("does not heal when it cannot, but the delay keeps counting", () => {
    const p = damaged(50);
    regenerate(p, REGEN_DELAY_MS + 1000, false);
    expect(p.health).toBe(50);
    expect(p.msSinceDamage).toBe(REGEN_DELAY_MS + 1000);
    regenerate(p, 1000);
    expect(p.health).toBeCloseTo(50 + REGEN); // the full second counts: the delay is already over
  });

  it("Bog Troll: regenerates 3% per second during the delay (so also while fighting), then 5%", () => {
    const TROLL = NPC_TYPES.find((t) => t.name === "Bog Troll")!;
    const troll = createBall("t", TROLL.name, 0, 0, TROLL.element, true, TROLL.stats);
    troll.brain = createNpcBrain(TROLL, 0, 0, openMap(10));
    troll.health = 100;
    troll.msSinceDamage = 0;
    regenerate(troll, 1000);
    expect(troll.health).toBeCloseTo(100 + 27); // 3% of 900
    // Half a second of the delay left, then half a second of normal regeneration (5%: 45 per second).
    troll.msSinceDamage = REGEN_DELAY_MS - 500;
    regenerate(troll, 1000);
    expect(troll.health).toBeCloseTo(127 + 13.5 + 22.5);
  });

  it("does not go above max health", () => {
    const p = damaged(FULL - 1);
    regenerate(p, REGEN_DELAY_MS + 60_000);
    expect(p.health).toBe(FULL);
  });
});
