import { describe, it, expect } from "vitest";
import {
  ELEMENT_COLORS,
  LEVEL_UP_POPUP_FADE_START,
  LEVEL_UP_POPUP_MS,
  LEVEL_UP_POPUP_RISE,
  perElement,
  type PerElement,
} from "@wowrs/shared";
import { LevelUpPopups } from "./levelUpPopups";

/** Levels of melee; ranged and magic at 1. */
const inMelee = (melee: PerElement) => ({ melee, ranged: perElement(1), magic: perElement(1) });

describe("LevelUpPopups", () => {
  it("does not show a popup when joining", () => {
    const p = new LevelUpPopups();
    p.update(0, inMelee({ ...perElement(1), fire: 15 }));
    expect(p.visible(0)).toEqual([]);
  });

  it("shows '<Element> Level N!' in the element's color on a level up", () => {
    const p = new LevelUpPopups();
    p.update(0, inMelee({ ...perElement(1), fire: 14 }));
    p.update(100, inMelee({ ...perElement(1), fire: 15 }));
    expect(p.visible(100)).toEqual([{ text: "Fire melee level 15!", color: ELEMENT_COLORS.fire, alpha: 1, rise: 0 }]);
  });

  it("rises over time and fades out", () => {
    const p = new LevelUpPopups();
    p.update(0, inMelee(perElement(1)));
    p.update(0, inMelee({ ...perElement(1), water: 2 }));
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
    p.update(0, inMelee(perElement(1)));
    p.update(50, inMelee({ ...perElement(1), ice: 4 }));
    expect(p.visible(50).map((v) => v.text)).toEqual(["Ice melee level 4!"]);
  });

  it("shows popups for several elements at once", () => {
    const p = new LevelUpPopups();
    p.update(0, inMelee(perElement(1)));
    p.update(50, inMelee({ ...perElement(1), fire: 2, steam: 2 }));
    expect(p.visible(50).map((v) => v.text)).toEqual(["Fire melee level 2!", "Steam melee level 2!"]);
  });

  it("shows a level up in every combat style, also when switching style", () => {
    const p = new LevelUpPopups();
    p.update(0, inMelee(perElement(1)));
    p.update(50, { melee: perElement(1), ranged: { ...perElement(1), lava: 7 }, magic: perElement(1) });
    expect(p.visible(50).map((v) => v.text)).toEqual(["Lava ranged level 7!"]);
  });

  it("removes finished popups and forgets everything after clear", () => {
    const p = new LevelUpPopups();
    p.update(0, inMelee(perElement(1)));
    p.update(0, inMelee({ ...perElement(1), fire: 2 }));
    p.update(LEVEL_UP_POPUP_MS + 1, inMelee({ ...perElement(1), fire: 2 }));
    expect(p.visible(LEVEL_UP_POPUP_MS + 1)).toEqual([]);
    p.update(LEVEL_UP_POPUP_MS + 2, inMelee({ ...perElement(1), fire: 3 }));
    p.clear();
    expect(p.visible(LEVEL_UP_POPUP_MS + 2)).toEqual([]);
  });

  it("dismiss removes all popups immediately", () => {
    const p = new LevelUpPopups();
    p.update(0, inMelee(perElement(1)));
    p.update(10, inMelee({ ...perElement(1), fire: 2 }));
    p.dismiss();
    expect(p.visible(10)).toEqual([]);
  });

});
