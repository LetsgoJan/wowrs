import { describe, it, expect } from "vitest";
import {
  DEFAULT_PLAYER_STATS,
  perElement,
  HEALTHBAR_FADE_DELAY_MS,
  HEALTHBAR_FADE_MS,
  type PlayerState,
} from "@wowrs/shared";
import { HealthBarFader } from "./healthBar";

function player(health: number, maxHealth = 100): PlayerState {
  return { ...DEFAULT_PLAYER_STATS, id: "a", name: "a", x: 0, y: 0, element: "fire", isNpc: false, health, maxHealth, elementLevels: perElement(1), totalLevel: 7, inCombat: false };
}

describe("HealthBarFader", () => {
  it("is visible while health is not full", () => {
    const f = new HealthBarFader();
    f.update(0, [player(50)]);
    expect(f.alpha("a", 100_000)).toBe(1);
  });

  it("stays visible for 3 seconds at full, then fades and disappears", () => {
    const f = new HealthBarFader();
    f.update(0, [player(100)]);
    expect(f.alpha("a", HEALTHBAR_FADE_DELAY_MS)).toBe(1);
    expect(f.alpha("a", HEALTHBAR_FADE_DELAY_MS + HEALTHBAR_FADE_MS / 2)).toBeCloseTo(0.5);
    expect(f.alpha("a", HEALTHBAR_FADE_DELAY_MS + HEALTHBAR_FADE_MS)).toBe(0);
    expect(f.alpha("a", 100_000)).toBe(0);
  });

  it("counts from the moment health became full", () => {
    const f = new HealthBarFader();
    f.update(0, [player(90)]);
    f.update(1000, [player(100)]);
    f.update(2000, [player(100)]);
    expect(f.alpha("a", 1000 + HEALTHBAR_FADE_DELAY_MS)).toBe(1);
    expect(f.alpha("a", 1000 + HEALTHBAR_FADE_DELAY_MS + HEALTHBAR_FADE_MS)).toBe(0);
  });

  it("is visible again immediately on damage", () => {
    const f = new HealthBarFader();
    f.update(0, [player(100)]);
    f.update(10_000, [player(80)]);
    expect(f.alpha("a", 10_000)).toBe(1);
  });

  it("forgets players that are gone", () => {
    const f = new HealthBarFader();
    f.update(0, [player(100)]);
    f.update(10_000, []);
    f.update(10_000, [player(100)]); // back: the 3 seconds start over
    expect(f.alpha("a", 12_000)).toBe(1);
  });
});
