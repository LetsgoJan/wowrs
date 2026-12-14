import { describe, it, expect } from "vitest";
import { PotionCooldown } from "./potionCooldown";

describe("potion cooldown", () => {
  it("is not shown before a potion is drunk", () => {
    expect(new PotionCooldown().visible(0)).toBeNull();
  });

  it("counts down the seconds and then disappears", () => {
    const cooldown = new PotionCooldown();
    cooldown.start(3000, 1000);
    expect(cooldown.visible(1000)).toEqual({ fraction: 1, seconds: 3 });
    expect(cooldown.visible(2500)).toEqual({ fraction: 0.5, seconds: 2 });
    expect(cooldown.visible(3999)?.seconds).toBe(1);
    expect(cooldown.visible(4000)).toBeNull();
  });

  it("starts again with the next potion, and can be cleared", () => {
    const cooldown = new PotionCooldown();
    cooldown.start(3000, 0);
    cooldown.start(3000, 5000);
    expect(cooldown.visible(5000)?.fraction).toBe(1);
    cooldown.clear();
    expect(cooldown.visible(5000)).toBeNull();
  });
});
