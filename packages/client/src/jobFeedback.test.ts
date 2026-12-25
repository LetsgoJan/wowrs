import { describe, it, expect } from "vitest";
import { COIN_POPUP_MS, JOB_NOTICE_MS } from "@prymoris/shared";
import { COIN_POPUP_RISE, CoinPopups, Notice } from "./jobFeedback";

describe("notice", () => {
  it("shows a message for 3 seconds, fading out at the end; a new one replaces it", () => {
    const n = new Notice();
    expect(n.visible(0)).toBeNull();
    n.show("You need Water to fish. Change your element at the Wizard.", 1000);
    expect(n.visible(1000)).toEqual({ text: "You need Water to fish. Change your element at the Wizard.", alpha: 1 });
    expect(n.visible(1000 + JOB_NOTICE_MS - 250)!.alpha).toBeCloseTo(0.5);
    expect(n.visible(1000 + JOB_NOTICE_MS)).toBeNull();
    n.show("A", 5000);
    n.show("B", 5100);
    expect(n.visible(5100)!.text).toBe("B");
  });
});

describe("coin popups", () => {
  it("rise and fade out in 1.5 seconds", () => {
    const c = new CoinPopups();
    c.add(1234, 0);
    expect(c.visible(0)).toEqual([{ text: "+1,234 coins", alpha: 1, rise: 0 }]);
    const half = c.visible(COIN_POPUP_MS / 2)[0];
    expect(half.alpha).toBeCloseTo(0.5);
    expect(half.rise).toBeCloseTo(COIN_POPUP_RISE / 2);
    expect(c.visible(COIN_POPUP_MS)).toEqual([]);
  });
});
