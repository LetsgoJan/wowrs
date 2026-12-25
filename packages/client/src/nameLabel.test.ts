import { describe, it, expect } from "vitest";
import { ELEMENT_COLORS, perElement, xpForLevel } from "@prymoris/shared";
import { LABEL_BORDER_COLOR, nameLabel, nameLabelStyle, shortLabel } from "./nameLabel";

describe("nameLabel", () => {
  it("shows the name with the level of the active element", () => {
    expect(nameLabel({ name: "Goblin", element: "earth", elementLevels: perElement(1), friendly: false, style: "melee" })).toBe("Goblin (1)");
    expect(nameLabel({ name: "Frog", element: "water", elementLevels: { ...perElement(1), water: 8 }, friendly: false, style: "melee" })).toBe(
      "Frog (8)",
    );
  });

  it("follows the active element", () => {
    const levels = { ...perElement(1), fire: 12, ice: 3 };
    expect(nameLabel({ name: "Alice", element: "fire", elementLevels: levels, friendly: false, style: "melee" })).toBe("Alice (12)");
    expect(nameLabel({ name: "Alice", element: "ice", elementLevels: levels, friendly: false, style: "melee" })).toBe("Alice (3)");
    // With balanced levels in the arena everybody fights with the same one.
    expect(nameLabel({ name: "Alice", element: "ice", elementLevels: levels, friendly: false, style: "melee", balanced: true })).toBe("Alice (50)");
  });

  it("for a player: the level of the active element in the active combat style", () => {
    const styleXp = { melee: perElement(0), ranged: { ...perElement(0), fire: xpForLevel(40) }, magic: { ...perElement(0), fire: xpForLevel(20) } };
    const alice = { name: "Alice", element: "fire" as const, elementLevels: { ...perElement(1), fire: 40 }, friendly: false, styleXp };
    expect(nameLabel({ ...alice, style: "ranged" })).toBe("Alice (40)");
    expect(nameLabel({ ...alice, style: "magic" })).toBe("Alice (20)");
    expect(nameLabel({ ...alice, style: "melee" })).toBe("Alice (1)");
  });
});

describe("shortLabel", () => {
  it("is only the level, or nothing without one", () => {
    expect(["Baby Crow (3)", "Alice (12)", "Wizard"].map(shortLabel)).toEqual(["(3)", "(12)", null]);
  });
});

describe("nameLabelStyle", () => {
  it("draws an NPC's label in the color of its element with a dark border", () => {
    expect(nameLabelStyle({ isNpc: true, element: "lava", friendly: false })).toEqual({ fill: ELEMENT_COLORS.lava, border: LABEL_BORDER_COLOR });
    expect(nameLabelStyle({ isNpc: true, element: "ice", friendly: false }).fill).toBe(ELEMENT_COLORS.ice);
  });

  it("draws a player's label white with the dark border", () => {
    expect(nameLabelStyle({ isNpc: false, element: "lava", friendly: false })).toEqual({ fill: "#fff", border: LABEL_BORDER_COLOR });
  });
});

describe("the Wizard's label", () => {
  it("is just its name, white with the dark border", () => {
    expect(nameLabel({ name: "Wizard", element: "nature", elementLevels: perElement(1), friendly: true, style: "melee" })).toBe("Wizard");
  });

  it("shows the total level of the Eldergrove Ancient, whose element keeps changing", () => {
    expect(nameLabel({ name: "Eldergrove Ancient", element: "fire", elementLevels: perElement(9), totalLevel: 153, friendly: false, style: "melee" })).toBe("Eldergrove Ancient (153)");
    expect(nameLabelStyle({ isNpc: true, element: "nature", friendly: true })).toEqual({ fill: "#fff", border: LABEL_BORDER_COLOR });
  });
});
