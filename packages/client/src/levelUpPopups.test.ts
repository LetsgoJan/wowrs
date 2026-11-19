import { describe, it, expect } from "vitest";
import {
  ELEMENT_COLORS,
  LEVEL_UP_POPUP_FADE_START,
  LEVEL_UP_POPUP_MS,
  LEVEL_UP_POPUP_RISE,
  perElement,
} from "@wowrs/shared";
import { LevelUpPopups } from "./levelUpPopups";

describe("LevelUpPopups", () => {
  it("does not show a popup when joining", () => {
    const p = new LevelUpPopups();
    p.update(0, { ...perElement(1), fire: 15 });
    expect(p.visible(0)).toEqual([]);
  });

  it("shows '<Element> Level N!' in the element's color on a level up", () => {
    const p = new LevelUpPopups();
    p.update(0, { ...perElement(1), fire: 14 });
    p.update(100, { ...perElement(1), fire: 15 });
    expect(p.visible(100)).toEqual([{ text: "Fire Level 15!", color: ELEMENT_COLORS.fire, alpha: 1, rise: 0 }]);
  });

  it("rises over time and fades out", () => {
    const p = new LevelUpPopups();
    p.update(0, perElement(1));
    p.update(0, { ...perElement(1), water: 2 });
    const fadeStart = LEVEL_UP_POPUP_FADE_START * LEVEL_UP_POPUP_MS;
    expect(p.visible(fadeStart)[0].alpha).toBe(1);
    expect(p.visible(LEVEL_UP_POPUP_MS / 2)[0].rise).toBeCloseTo(LEVEL_UP_POPUP_RISE / 2);
    const late = p.visible(LEVEL_UP_POPUP_MS * 0.9)[0];
    expect(late.alpha).toBeGreaterThan(0);
    expect(late.alpha).toBeLessThan(1);
    expect(p.visible(LEVEL_UP_POPUP_MS)).toEqual([]);
  });

  it("shows one popup with the new level when jumping several levels", () => {
    const p = new LevelUpPopups();
    p.update(0, perElement(1));
    p.update(50, { ...perElement(1), ice: 4 });
    expect(p.visible(50).map((v) => v.text)).toEqual(["Ice Level 4!"]);
  });

  it("shows popups for several elements at once", () => {
    const p = new LevelUpPopups();
    p.update(0, perElement(1));
    p.update(50, { ...perElement(1), fire: 2, steam: 2 });
    expect(p.visible(50).map((v) => v.text)).toEqual(["Fire Level 2!", "Steam Level 2!"]);
  });

  it("removes finished popups and forgets everything after clear", () => {
    const p = new LevelUpPopups();
    p.update(0, perElement(1));
    p.update(0, { ...perElement(1), fire: 2 });
    p.update(LEVEL_UP_POPUP_MS + 1, { ...perElement(1), fire: 2 });
    expect(p.visible(LEVEL_UP_POPUP_MS + 1)).toEqual([]);
    p.update(LEVEL_UP_POPUP_MS + 2, { ...perElement(1), fire: 3 });
    p.clear();
    expect(p.visible(LEVEL_UP_POPUP_MS + 2)).toEqual([]);
  });

  it("dismiss removes all popups immediately", () => {
    const p = new LevelUpPopups();
    p.update(0, perElement(1));
    p.update(10, { ...perElement(1), fire: 2 });
    p.dismiss();
    expect(p.visible(10)).toEqual([]);
  });

  it("shows no popup for a level up during the quiet period, also afterwards", () => {
    const p = new LevelUpPopups();
    p.update(0, perElement(1));
    p.update(10, { ...perElement(1), fire: 2 }, false);
    expect(p.visible(10)).toEqual([]);
    p.update(20, { ...perElement(1), fire: 2 });
    expect(p.visible(20)).toEqual([]);
  });
});
