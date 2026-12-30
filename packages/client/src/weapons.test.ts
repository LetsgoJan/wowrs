import { describe, expect, it } from "vitest";
import { COMBAT_STYLES, ELEMENT_COLORS } from "@prymoris/shared";
import { mixColors, type Held } from "./figure";
import { heldWeapon } from "./weapons";

/** The colors that are filled and stroked while a weapon is drawn. */
function colorsOf(held: Held, white = 0): string[] {
  const colors: string[] = [];
  const gradient = { addColorStop: () => {} };
  const ctx = new Proxy({} as Record<string, unknown>, {
    get: (own, key) => (key === "createRadialGradient" ? () => gradient : key in own ? own[key as string] : () => {}),
    set: (own, key, value) => {
      own[key as string] = value;
      if ((key === "fillStyle" || key === "strokeStyle") && typeof value === "string") colors.push(value);
      return true;
    },
  });
  ctx.globalAlpha = 1;
  held.draw(ctx as unknown as CanvasRenderingContext2D, white);
  return colors;
}
const fire = mixColors(ELEMENT_COLORS.fire, "#ffffff", 0);

describe("the weapon that a player holds", () => {
  it("looks different for every combat style", () => {
    expect(new Set(COMBAT_STYLES.map((style) => JSON.stringify(colorsOf(heldWeapon(style, "fire"))))).size).toBe(3);
  });

  it("keeps the blade of steel: only the glow has the color of the element", () => {
    const colors = colorsOf(heldWeapon("melee", "fire"));
    expect(colors).not.toContain(fire);
    expect(colors).toContain(mixColors(ELEMENT_COLORS.fire, "#ffffff", 0.15));
  });

  it("leaves the sword to the swing while it swings", () => {
    expect(colorsOf(heldWeapon("melee", "fire", { swinging: true }))).toEqual([]);
  });

  it("has an arrow, with a head in the color of the element, only while shooting", () => {
    expect(colorsOf(heldWeapon("ranged", "fire"))).not.toContain(fire);
    expect(colorsOf(heldWeapon("ranged", "fire", { shot: 0.5 }))).toContain(fire);
  });

  it("pulls the hand on the string back", () => {
    const hand = (shot?: number) => heldWeapon("ranged", "fire", { shot }).hands[1][0];
    expect(hand(1)).toBeLessThan(hand());
    expect(hand(1.2)).toBe(hand(1));
  });

  it("turns white with a player that recalls", () => {
    expect(colorsOf(heldWeapon("magic", "fire"), 1)).not.toContain(fire);
  });
});
