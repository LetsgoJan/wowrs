import { describe, it, expect } from "vitest";
import { ELEMENT_COLORS, perElement } from "@wowrs/shared";
import { LABEL_BORDER_COLOR, nameLabel, nameLabelStyle } from "./nameLabel";

describe("nameLabel", () => {
  it("shows the name with the level of the active element", () => {
    expect(nameLabel({ name: "Goblin", element: "earth", elementLevels: perElement(1) })).toBe("Goblin (1)");
    expect(nameLabel({ name: "Frog", element: "water", elementLevels: { ...perElement(1), water: 8 } })).toBe(
      "Frog (8)",
    );
  });

  it("follows the active element", () => {
    const levels = { ...perElement(1), fire: 12, ice: 3 };
    expect(nameLabel({ name: "Alice", element: "fire", elementLevels: levels })).toBe("Alice (12)");
    expect(nameLabel({ name: "Alice", element: "ice", elementLevels: levels })).toBe("Alice (3)");
  });
});

describe("nameLabelStyle", () => {
  it("draws an NPC's label in the color of its element with a dark border", () => {
    expect(nameLabelStyle({ isNpc: true, element: "lava" })).toEqual({ fill: ELEMENT_COLORS.lava, border: LABEL_BORDER_COLOR });
    expect(nameLabelStyle({ isNpc: true, element: "ice" }).fill).toBe(ELEMENT_COLORS.ice);
  });

  it("draws a player's label black without a border", () => {
    expect(nameLabelStyle({ isNpc: false, element: "lava" })).toEqual({ fill: "#000", border: null });
  });
});
