import { describe, it, expect } from "vitest";
import { XP_BAR_FADE_DELAY_MS, XP_BAR_FADE_MS, perElement } from "@wowrs/shared";
import { XpBarFader, xpBarText } from "./xpBar";

describe("XpBarFader", () => {
  it("shows nothing for elements that have not gained XP", () => {
    const f = new XpBarFader();
    f.update(0, perElement(0));
    f.update(100, perElement(0));
    expect(f.alpha("fire", 100)).toBe(0);
  });

  it("does not treat the first update (joining) as a gain", () => {
    const f = new XpBarFader();
    f.update(0, { ...perElement(0), fire: 500 });
    expect(f.alpha("fire", 0)).toBe(0);
  });

  it("shows the bar of the element that gained XP, then fades it", () => {
    const f = new XpBarFader();
    f.update(0, perElement(0));
    f.update(1000, { ...perElement(0), water: 2 });
    expect(f.alpha("water", 1000)).toBe(1);
    expect(f.alpha("fire", 1000)).toBe(0);
    expect(f.alpha("water", 1000 + XP_BAR_FADE_DELAY_MS)).toBe(1);
    expect(f.alpha("water", 1000 + XP_BAR_FADE_DELAY_MS + XP_BAR_FADE_MS / 2)).toBeCloseTo(0.5);
    expect(f.alpha("water", 1000 + XP_BAR_FADE_DELAY_MS + XP_BAR_FADE_MS)).toBe(0);
  });

  it("stays visible while XP keeps coming in", () => {
    const f = new XpBarFader();
    f.update(0, perElement(0));
    f.update(1000, { ...perElement(0), fire: 1 });
    f.update(3500, { ...perElement(0), fire: 2 });
    expect(f.alpha("fire", 3500 + XP_BAR_FADE_DELAY_MS)).toBe(1);
  });

  it("forgets everything after clear", () => {
    const f = new XpBarFader();
    f.update(0, perElement(0));
    f.update(10, { ...perElement(0), fire: 1 });
    f.clear();
    expect(f.alpha("fire", 10)).toBe(0);
  });

  it("dismiss hides all bars immediately", () => {
    const f = new XpBarFader();
    f.update(0, perElement(0));
    f.update(10, { ...perElement(0), fire: 1, ice: 1 });
    f.dismiss();
    expect(f.alpha("fire", 10)).toBe(0);
    expect(f.alpha("ice", 10)).toBe(0);
  });

  it("ignores gains during the quiet period, also afterwards", () => {
    const f = new XpBarFader();
    f.update(0, perElement(0));
    f.update(10, { ...perElement(0), fire: 1 }, false);
    expect(f.alpha("fire", 10)).toBe(0);
    f.update(20, { ...perElement(0), fire: 1 }); // quiet over, no new XP
    expect(f.alpha("fire", 20)).toBe(0);
    f.update(30, { ...perElement(0), fire: 2 }); // new XP after the quiet period
    expect(f.alpha("fire", 30)).toBe(1);
  });
});

describe("xpBarText", () => {
  it("shows XP within the level / XP the level takes", () => {
    expect(xpBarText(0)).toBe("0/83");
    expect(xpBarText(120)).toBe("37/91"); // level 2 starts at 83, level 3 at 174
    expect(xpBarText(120.9)).toBe("37/91");
  });

  it("shows MAX at level 99", () => {
    expect(xpBarText(13_034_431)).toBe("MAX");
  });
});
