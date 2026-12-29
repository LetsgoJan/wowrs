import { perElement } from "@prymoris/shared";
import { describe, expect, it } from "vitest";
import { healthBarPlace } from "./healthBar";
import { DamagePopups, HIT_POPUP_MS, XpPopup, damagePlace, popupNumber, withoutOverlap } from "./hitPopups";

const hit = { id: "a", x: 1, y: 2, amount: 12.4, at: 100 };

describe("popupNumber", () => {
  it("is whole, has a decimal below 1, and is nothing for nothing", () => {
    expect([12.4, 1234, 0.25, 0.01, 0, -5].map(popupNumber)).toEqual(["12", "1,234", "0.3", null, null, null]);
  });
});

describe("DamagePopups", () => {
  it("shows a hit on the ball when the balls are shown at that time, for a short while", () => {
    const popups = new DamagePopups();
    popups.receive([hit]);
    expect(popups.visible(99, [])).toEqual([]);
    expect(popups.visible(100, [{ id: "a", x: 5, y: 6, radius: 40 }])).toEqual([{ text: "-12", alpha: 1, x: 5, y: 6, radius: 40 }]);
    // The ball died: it stays where the ball was.
    expect(popups.visible(200, [])).toEqual([{ text: "-12", alpha: 1, x: 5, y: 6, radius: 40 }]);
    expect(popups.visible(100 + HIT_POPUP_MS, [])).toEqual([]);
  });

  it("knows the size of a ball that is gone when the hit that killed it shows", () => {
    const popups = new DamagePopups();
    popups.receive([hit]);
    popups.visible(99, [{ id: "a", x: 1, y: 2, radius: 40 }]);
    expect(popups.visible(100, [])[0].radius).toBe(40);
  });

  it("says when a shield stopped the hit", () => {
    const popups = new DamagePopups();
    popups.receive([{ ...hit, amount: 0, blocked: true }]);
    expect(popups.visible(100, []).map((p) => p.text)).toEqual(["Blocked"]);
  });

  it("replaces the popup of a ball by its next hit, not that of another ball", () => {
    const popups = new DamagePopups();
    popups.receive([hit, { ...hit, id: "b" }, { ...hit, amount: 7, at: 300 }]);
    expect(popups.visible(200, []).map((p) => p.text)).toEqual(["-12", "-12"]);
    expect(popups.visible(300, []).map((p) => p.text)).toEqual(["-7", "-12"]);
    expect(popups.visible(300 + HIT_POPUP_MS - 1, []).map((p) => p.text)).toEqual(["-7"]);
  });
});

describe("damagePlace", () => {
  it("is diagonally above the right end of the health bar, as far in pixels at every zoom", () => {
    const ball = { x: 100, y: 50, radius: 60 };
    const bar = healthBarPlace(ball);
    for (const zoom of [1, 2]) {
      const { x, y } = damagePlace(ball, zoom);
      expect(x - (bar.x + bar.width) * zoom).toBe(10);
      expect(bar.y * zoom - y).toBe(12);
    }
  });
});

describe("XpPopup", () => {
  it("shows what was earned since the last update, not the XP at joining; new XP replaces it", () => {
    const popup = new XpPopup();
    popup.update(0, { ...perElement(0), fire: 500 });
    expect(popup.visible(0)).toBeNull();
    popup.update(100, { ...perElement(0), fire: 510 });
    popup.update(150, { ...perElement(0), fire: 510 });
    expect(popup.visible(150)?.text).toBe("+10");
    popup.update(200, { ...perElement(3), fire: 510 });
    expect(popup.visible(200)?.text).toBe("+18");
    expect(popup.visible(200 + HIT_POPUP_MS)).toBeNull();
  });
});

describe("withoutOverlap", () => {
  it("leaves popups that are apart where they are", () => {
    const apart = [{ x: 0, y: 0, width: 30 }, { x: 100, y: 0, width: 30 }, { x: 0, y: 40, width: 30 }];
    expect(withoutOverlap(apart)).toEqual(apart);
  });

  it("moves a popup to the closest free height, or only up", () => {
    const first = { x: 0, y: 0, width: 30 };
    const moved = (y: number, up?: boolean) => withoutOverlap([first, { x: 5, y, width: 30, up }])[1].y;
    expect([moved(4), moved(-4), moved(4, true)]).toEqual([18, -18, -18]);
  });

  it("moves popups until none touches another", () => {
    const placed = withoutOverlap(Array.from({ length: 12 }, (_, i) => ({ x: (i % 4) * 9, y: (i % 3) * 5, width: 30 })));
    expect(placed[0].y).toBe(0);
    for (const [i, a] of placed.entries()) {
      for (const b of placed.slice(i + 1)) expect(Math.abs(a.x - b.x) >= 30 || Math.abs(a.y - b.y) >= 16).toBe(true);
    }
  });
});
