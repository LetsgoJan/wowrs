import { describe, it, expect } from "vitest";
import {
  DEFAULT_PLAYER_STATS,
  HEALTHBAR_FADE_DELAY_MS,
  HEALTHBAR_FADE_MS,
  type PlayerState,
} from "@wowrs/shared";
import { HealthBarFader } from "./healthBar";

function player(health: number, maxHealth = 100): PlayerState {
  return { ...DEFAULT_PLAYER_STATS, id: "a", name: "a", x: 0, y: 0, element: "vuur", isNpc: false, health, maxHealth, totalLevel: 7 };
}

describe("HealthBarFader", () => {
  it("is zichtbaar zolang de health niet vol is", () => {
    const f = new HealthBarFader();
    f.update(0, [player(50)]);
    expect(f.alpha("a", 100_000)).toBe(1);
  });

  it("blijft 3 seconden zichtbaar op vol, vervaagt dan en verdwijnt", () => {
    const f = new HealthBarFader();
    f.update(0, [player(100)]);
    expect(f.alpha("a", HEALTHBAR_FADE_DELAY_MS)).toBe(1);
    expect(f.alpha("a", HEALTHBAR_FADE_DELAY_MS + HEALTHBAR_FADE_MS / 2)).toBeCloseTo(0.5);
    expect(f.alpha("a", HEALTHBAR_FADE_DELAY_MS + HEALTHBAR_FADE_MS)).toBe(0);
    expect(f.alpha("a", 100_000)).toBe(0);
  });

  it("telt vanaf het moment dat de health vol werd", () => {
    const f = new HealthBarFader();
    f.update(0, [player(90)]);
    f.update(1000, [player(100)]);
    f.update(2000, [player(100)]);
    expect(f.alpha("a", 1000 + HEALTHBAR_FADE_DELAY_MS)).toBe(1);
    expect(f.alpha("a", 1000 + HEALTHBAR_FADE_DELAY_MS + HEALTHBAR_FADE_MS)).toBe(0);
  });

  it("is meteen weer zichtbaar bij schade", () => {
    const f = new HealthBarFader();
    f.update(0, [player(100)]);
    f.update(10_000, [player(80)]);
    expect(f.alpha("a", 10_000)).toBe(1);
  });

  it("vergeet spelers die weg zijn", () => {
    const f = new HealthBarFader();
    f.update(0, [player(100)]);
    f.update(10_000, []);
    f.update(10_000, [player(100)]); // terug: de 3 seconden beginnen opnieuw
    expect(f.alpha("a", 12_000)).toBe(1);
  });
});
