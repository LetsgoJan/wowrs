import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { BANK_MAX_SLOTS, emptyBank } from "@prymoris/shared";
import { bankLayout, bankTarget } from "./bankScreen";
import { inventoryLayout } from "./inventoryScreen";
import type { Rect } from "./rect";
import { onShopCross, shopLayout } from "./shopScreen";
import { storeLayout, storeTarget } from "./storeScreen";
import { forgeLayout } from "./forgeScreen";
import { touchMode } from "./touchMode";

/** The inventory, shop, bank and store on phones held sideways: a small one with the bars of the browser, a usual one, and a tablet. */
const SCREENS = [[667, 320], [844, 390], [1180, 820]] as const;

const inside = (r: Rect, o: Rect) => r.x >= o.x && r.y >= o.y && r.x + r.width <= o.x + o.width + 0.01 && r.y + r.height <= o.y + o.height + 0.01;
const overlap = (a: Rect, b: Rect) => a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;
const middle = (r: Rect) => [r.x + r.width / 2, r.y + r.height / 2] as const;

describe.each(SCREENS)("the panels on a touch screen of %i x %i", (W, H) => {
  beforeEach(() => void (touchMode.on = true));
  afterEach(() => void (touchMode.on = false));
  const screen = { x: 0, y: 0, width: W, height: H };

  it("the whole inventory fits, with slots large enough for a finger", () => {
    const { panel, tabs, slots, equipment, skills, total } = inventoryLayout(W, H);
    expect(inside(panel, screen)).toBe(true);
    for (const r of [...tabs, ...slots, ...equipment, ...skills.map((s) => s.rect), total]) expect(inside(r, panel)).toBe(true);
    for (const tab of tabs) for (const r of [...slots, ...equipment, total]) expect(overlap(tab, r)).toBe(false);
    expect(slots[0].width).toBeGreaterThanOrEqual(32);
    equipment.forEach((r, i) => equipment.slice(i + 1).forEach((o) => expect(overlap(r, o)).toBe(false)));
  });

  it("the shop, the bank and the store are next to it", () => {
    const { panel } = inventoryLayout(W, H);
    for (const other of [shopLayout(W, H).panel, storeLayout(W, H).panel, forgeLayout(W, H).panel, bankLayout(W, H, BANK_MAX_SLOTS).panel, bankLayout(W, H, 28).panel]) {
      expect(inside(other, screen)).toBe(true);
      expect(overlap(other, panel)).toBe(false);
    }
  });

  it("every slot of a large bank is on one of its pages", () => {
    const bank = emptyBank();
    while (bank.length < BANK_MAX_SLOTS) bank.push(null);
    const found: number[] = [];
    const { pages } = bankLayout(W, H, bank.length);
    for (let page = 0; page < pages; page++) {
      const { panel, slots, turn, depositAll } = bankLayout(W, H, bank.length, page);
      for (const s of slots) {
        expect(inside(s, panel)).toBe(true);
        const target = bankTarget(W, H, bank, ...middle(s), page);
        if (target !== null && typeof target === "object" && "slot" in target) found.push(target.slot);
      }
      expect(bankTarget(W, H, bank, ...middle(depositAll), page)).toBe("depositAll");
      if (!turn) continue;
      expect(turn.back.x).toBeGreaterThan(panel.x + 100); // room for the title
      expect(bankTarget(W, H, bank, ...middle(turn.next), page)).toEqual({ page: Math.min(pages - 1, page + 1) });
      expect(bankTarget(W, H, bank, ...middle(turn.back), page)).toEqual({ page: Math.max(0, page - 1) });
    }
    expect(found).toEqual(bank.map((_, i) => i));
    // A page that is not there any more is the last one.
    expect(bankLayout(W, H, bank.length, 99).page).toBe(pages - 1);
  });

  it("close with a cross in the corner", () => {
    const corner = ({ x, y, width }: Rect) => [x + width - 10, y + 10] as const;
    expect(onShopCross(W, H, ...corner(shopLayout(W, H).panel))).toBe(true);
    expect(storeTarget(W, H, ...corner(storeLayout(W, H).panel))).toBe("close");
    expect(bankTarget(W, H, emptyBank(), ...corner(bankLayout(W, H, 28).panel))).toBe("close");
    touchMode.on = false;
    expect(onShopCross(W, H, ...corner(shopLayout(W, H).panel))).toBe(false);
  });
});
