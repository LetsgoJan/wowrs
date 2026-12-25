import { describe, it, expect } from "vitest";
import { ELEMENTS, type PerElement, type StyleLevels } from "@prymoris/shared";
import { petClick, petSlots } from "./petSlots";

const perElement = (overrides: Partial<PerElement> = {}): PerElement => ({ ...(Object.fromEntries(ELEMENTS.map((e) => [e, 1])) as PerElement), ...overrides });
/** The same levels in all three combat styles. */
const levels = (overrides: Partial<PerElement> = {}): StyleLevels => ({ melee: perElement(overrides), ranged: perElement(overrides), magic: perElement(overrides) });

describe("the pets window", () => {
  it("has a slot for every pet; a locked one says what unlocks it", () => {
    const slots = petSlots(levels({ water: 99 }), "water");
    expect(slots.map((s) => s.pet)).toEqual([...ELEMENTS]);
    expect(slots.find((s) => s.pet === "water")).toEqual({ pet: "water", unlocked: true, chosen: true, label: "Water" });
    expect(slots.find((s) => s.pet === "fire")).toEqual({ pet: "fire", unlocked: false, chosen: false, label: "Fire 99 x3" });
  });

  it("a click takes an unlocked pet, puts the own pet away, and does nothing on a locked one", () => {
    const slots = petSlots(levels({ water: 99, ice: 99 }), "water");
    const click = (pet: string) => petClick(slots.find((s) => s.pet === pet)!);
    expect(click("ice")).toEqual({ type: "choosePet", pet: "ice" });
    expect(click("water")).toEqual({ type: "choosePet", pet: null });
    expect(click("fire")).toBeNull();
  });
});
