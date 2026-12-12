import { describe, it, expect } from "vitest";
import { SHOP_ARTICLES, UNDROPPABLE_ITEMS, USABLE_ITEMS, shopArticle } from "./shop";
import { itemValue } from "./jobs";

describe("the Wizard's shop", () => {
  it("sells health potions for 100 coins and the teleport scroll once for 1000", () => {
    expect(SHOP_ARTICLES).toEqual([
      { item: "healthPotion", price: 100, once: false },
      { item: "teleportScroll", price: 1000, once: true },
    ]);
    expect(shopArticle("fish")).toBeUndefined();
  });

  it("its articles are used by clicking them, the scroll cannot be dropped, and they are worth nothing at deposits", () => {
    expect(USABLE_ITEMS).toEqual(["healthPotion", "teleportScroll"]);
    expect(UNDROPPABLE_ITEMS).toEqual(["teleportScroll"]);
    for (const a of SHOP_ARTICLES) expect(itemValue(a.item)).toBe(0);
  });
});
