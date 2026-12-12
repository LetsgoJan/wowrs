import { describe, it, expect } from "vitest";
import { ELEMENTS, STRONG_DAMAGE_MULTIPLIER, elementDamageMultiplier } from "@wowrs/shared";
import { HELP_SECTIONS, elementCircle } from "./helpText";

describe("the help window", () => {
  it("shows all elements in a circle in which each is strong against the next", () => {
    const circle = elementCircle();
    expect([...circle].sort()).toEqual([...ELEMENTS].sort());
    circle.forEach((e, i) => expect(elementDamageMultiplier(e, circle[(i + 1) % circle.length])).toBe(STRONG_DAMAGE_MULTIPLIER));
  });

  it("fills in the numbers of the game rules", () => {
    const text = HELP_SECTIONS.flatMap((s) => s.lines).join(" ");
    expect(text).toContain("after 3 seconds without damage");
    expect(text).toContain("from level 5");
    expect(text).not.toMatch(/undefined|NaN/);
  });
});
