import { describe, it, expect } from "vitest";
import {
  DEFAULT_PLAYER_STATS,
  perElement,
  HEALTHBAR_FADE_DELAY_MS,
  HEALTHBAR_FADE_MS,
  type BallState,
} from "@wowrs/shared";
import { HealthBarFader } from "./healthBar";

function ball(health: number, maxHealth = 100): BallState {
  return { ...DEFAULT_PLAYER_STATS, id: "a", name: "a", x: 0, y: 0, radius: 10, element: "fire", style: "melee", isNpc: false, health, maxHealth, elementLevels: perElement(1), totalLevel: 7, inCombat: false, frozen: false, friendly: false, availableSpells: [], inputSeq: 0, vx: 0, vy: 0, speedFactor: 1 };
}

describe("HealthBarFader", () => {
  it("is visible while health is not full", () => {
    const f = new HealthBarFader();
    f.update(0, [ball(50)]);
    expect(f.alpha("a", 100_000)).toBe(1);
  });

  it("stays visible for 3 seconds at full, then fades and disappears", () => {
    const f = new HealthBarFader();
    f.update(-1, [ball(90)]);
    f.update(0, [ball(100)]);
    expect(f.alpha("a", HEALTHBAR_FADE_DELAY_MS)).toBe(1);
    expect(f.alpha("a", HEALTHBAR_FADE_DELAY_MS + HEALTHBAR_FADE_MS / 2)).toBeCloseTo(0.5);
    expect(f.alpha("a", HEALTHBAR_FADE_DELAY_MS + HEALTHBAR_FADE_MS)).toBe(0);
    expect(f.alpha("a", 100_000)).toBe(0);
  });

  it("counts from the moment health became full", () => {
    const f = new HealthBarFader();
    f.update(0, [ball(90)]);
    f.update(1000, [ball(100)]);
    f.update(2000, [ball(100)]);
    expect(f.alpha("a", 1000 + HEALTHBAR_FADE_DELAY_MS)).toBe(1);
    expect(f.alpha("a", 1000 + HEALTHBAR_FADE_DELAY_MS + HEALTHBAR_FADE_MS)).toBe(0);
  });

  it("is visible again immediately on damage", () => {
    const f = new HealthBarFader();
    f.update(0, [ball(100)]);
    f.update(10_000, [ball(80)]);
    expect(f.alpha("a", 10_000)).toBe(1);
  });

  it("is not there for a ball that comes into view with full health", () => {
    const f = new HealthBarFader();
    f.update(0, [ball(100)]);
    expect(f.alpha("a", 0)).toBe(0);
    f.update(1000, [ball(80)]);
    f.update(2000, []); // out of view
    f.update(3000, [ball(100)]); // and back, healed
    expect(f.alpha("a", 3000)).toBe(0);
  });
});
