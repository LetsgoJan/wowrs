import { describe, it, expect } from "vitest";
import { ELEMENTS, type PerElement, type StyleLevels } from "./index";
import { PET_LEVEL, petUnlocked, unlockedPets } from "./pets";

const perElement = (overrides: Partial<PerElement> = {}): PerElement => ({ ...(Object.fromEntries(ELEMENTS.map((e) => [e, 1])) as PerElement), ...overrides });
/** The same levels in all three combat styles. */
const levels = (overrides: Partial<PerElement> = {}): StyleLevels => ({ melee: perElement(overrides), ranged: perElement(overrides), magic: perElement(overrides) });

describe("pets", () => {
  it("level 99 in an element in all three combat styles unlocks the pet of that element", () => {
    expect(PET_LEVEL).toBe(99);
    expect(petUnlocked(levels({ water: 99 }), "water")).toBe(true);
    expect(petUnlocked(levels({ water: 98 }), "water")).toBe(false);
    expect(petUnlocked(levels({ water: 99 }), "fire")).toBe(false);
    // 99 in two styles is not enough.
    for (const style of ["melee", "ranged", "magic"] as const) {
      expect(petUnlocked({ ...levels({ water: 99 }), [style]: perElement({ water: 98 }) }, "water")).toBe(false);
    }
  });

  it("lists the unlocked pets in the order of the elements", () => {
    expect(unlockedPets(levels())).toEqual([]);
    expect(unlockedPets(levels({ steam: 99, fire: 99 }))).toEqual(["fire", "steam"]);
  });
});
