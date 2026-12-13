import { describe, it, expect } from "vitest";
import { SHOP_ARTICLES, UNDROPPABLE_ITEMS, USABLE_ITEMS, shopArticle, useHint } from "./shop";
import { itemValue } from "./jobs";

describe("the Wizard's shop", () => {
  it("sells health potions for 100 coins and the teleport scroll once for 1000", () => {
    expect(SHOP_ARTICLES).toMatchObject([
      { item: "healthPotion", price: 100, once: false },
      { item: "teleportScroll", price: 1000, once: true },
    ]);
    expect(shopArticle("fish")).toBeUndefined();
  });

  it("describes its articles, and tells how to use them from the inventory", () => {
    expect(shopArticle("healthPotion")!.description).toBe("Drink it to heal 20% of your max health. You can drink one every 3 seconds.");
    expect(shopArticle("teleportScroll")!.description).toContain("unlock teleporting");
    expect([useHint("healthPotion"), useHint("teleportScroll"), useHint("fish")]).toEqual(["Click to drink", "Click to use", null]);
  });

  it("its articles are used by clicking them, the scroll cannot be dropped, and they are worth nothing at deposits", () => {
    for (const a of SHOP_ARTICLES) expect(USABLE_ITEMS).toContain(a.item);
    expect(UNDROPPABLE_ITEMS).toContain("teleportScroll");
    expect(UNDROPPABLE_ITEMS).not.toContain("healthPotion");
    for (const a of SHOP_ARTICLES) expect(itemValue(a.item)).toBe(0);
  });
});
