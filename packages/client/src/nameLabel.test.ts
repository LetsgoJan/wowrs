import { describe, it, expect } from "vitest";
import { perElement } from "@wowrs/shared";
import { nameLabel } from "./nameLabel";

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
