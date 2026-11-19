import { describe, it, expect } from "vitest";
import { DEFAULT_PLAYER_STATS, REGEN_DELAY_MS, regenPerSecond } from "@wowrs/shared";
import { regenerate } from "./regeneration";
import { testPlayer } from "./testBalls";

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

  it("does not go above max health", () => {
    const p = damaged(FULL - 1);
    regenerate(p, REGEN_DELAY_MS + 60_000);
    expect(p.health).toBe(FULL);
  });
});
