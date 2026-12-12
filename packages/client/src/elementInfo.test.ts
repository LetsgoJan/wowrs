import { describe, it, expect } from "vitest";
import { ELEMENT_COLORS, ELEMENT_INFO_FADE_MS, ELEMENT_INFO_SHOW_MS } from "@wowrs/shared";
import { ElementInfoPopup, elementInfoLines, elementInfoPosition } from "./elementInfo";
import { STATS_PANEL } from "./statsPanel";

describe("ElementInfoPopup", () => {
  it("does not show when joining", () => {
    const p = new ElementInfoPopup();
    p.update(0, "fire");
    expect(p.alpha(0)).toBe(0);
  });

  it("shows after switching element, then fades", () => {
    const p = new ElementInfoPopup();
    p.update(0, "fire");
    p.update(100, "water");
    expect(p.alpha(100)).toBe(1);
    expect(p.alpha(100 + ELEMENT_INFO_SHOW_MS)).toBe(1);
    expect(p.alpha(100 + ELEMENT_INFO_SHOW_MS + ELEMENT_INFO_FADE_MS / 2)).toBeCloseTo(0.5);
    expect(p.alpha(100 + ELEMENT_INFO_SHOW_MS + ELEMENT_INFO_FADE_MS)).toBe(0);
  });

  it("does not show when the element stays the same", () => {
    const p = new ElementInfoPopup();
    p.update(0, "fire");
    p.update(100, "fire");
    expect(p.alpha(100)).toBe(0);
  });

  it("restarts the timer on every switch", () => {
    const p = new ElementInfoPopup();
    p.update(0, "fire");
    p.update(100, "water");
    p.update(2000, "ice");
    expect(p.alpha(2000 + ELEMENT_INFO_SHOW_MS)).toBe(1);
  });

  it("dismiss hides it immediately; a new switch shows it again", () => {
    const p = new ElementInfoPopup();
    p.update(0, "fire");
    p.update(100, "water");
    p.dismiss();
    expect(p.alpha(100)).toBe(0);
    p.update(200, "ice");
    expect(p.alpha(200)).toBe(1);
  });
});

describe("elementInfoLines", () => {
  it("lists strengths and weaknesses of fire with colored element names", () => {
    const text = elementInfoLines("fire").map((line) => line.map((s) => s.text).join(""));
    expect(text).toEqual([
      "Fire",
      "Strong against:",
      "+50%  Water",
      "+25%  Earth, Steam",
      "Weak against:",
      "+50%  Ice",
      "+25%  Lava, Nature",
    ]);
    const water = elementInfoLines("fire")[2].find((s) => s.text === "Water")!;
    expect(water.color).toBe(ELEMENT_COLORS.water);
  });
});

describe("element info position", () => {
  it("is top left, just right of the stats panel, with their tops level", () => {
    const { left, top } = elementInfoPosition();
    expect(top).toBe(STATS_PANEL.top);
    expect(left).toBeGreaterThan(STATS_PANEL.left + STATS_PANEL.width);
    expect(left - (STATS_PANEL.left + STATS_PANEL.width)).toBeLessThanOrEqual(20);
  });
});
