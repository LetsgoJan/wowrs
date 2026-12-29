import { describe, it, expect } from "vitest";
import { SHOP_ARTICLES, SHOP_NOTICES, TALISMANS, TALISMAN_ITEMS, isUsable, notForSale, shopArticle, useHint, wornEffect } from "./shop";
import { ELEMENTS } from "./elements";
import { equipmentSlotOf } from "./equipment";
import { itemValue } from "./jobs";

describe("the Wizard's shop", () => {
  it("sells health potions for 100 coins, the teleport scroll for 1000 and the Driftmoor Shell for 500", () => {
    expect(SHOP_ARTICLES).toMatchObject([
      { item: "healthPotion", price: 100 },
      { item: "teleportScroll", price: 1000 },
      { item: "driftmoorShell", price: 500 },
    ]);
    expect(shopArticle("fish")).toBeUndefined();
  });

  it("describes its articles, and tells how to use them from the inventory", () => {
    expect(shopArticle("healthPotion")!.description).toBe("Drink it to heal 20% of your max health. You can drink one every 3 seconds.");
    expect(shopArticle("teleportScroll")!.description).toContain("unlock teleporting");
    expect([useHint("healthPotion"), useHint("teleportScroll"), useHint("fish")]).toEqual(["Click to drink", "Click to use", null]);
  });

  it("its articles are used by clicking them, and they are worth nothing at deposits", () => {
    for (const a of SHOP_ARTICLES) expect(isUsable(a.item)).toBe(true);
    for (const a of SHOP_ARTICLES) expect(itemValue(a.item)).toBe(0);
  });

  it("sells the scroll once, and the shell only to who finished the quest and has none, also not in the bank", () => {
    expect(notForSale("healthPotion", { questDone: false })).toBeNull();
    expect(notForSale("teleportScroll", { questDone: false })).toBeNull();
    for (const had of [{ scrollBought: true }, { teleportUnlocked: true }]) expect(notForSale("teleportScroll", { questDone: false, ...had })?.label).toBe("Sold");
    expect(notForSale("driftmoorShell", { questDone: true })).toBeNull();
    expect(notForSale("driftmoorShell", { questDone: false })).toEqual({ label: "Locked", notice: SHOP_NOTICES.shellLocked });
    for (const has of [{ inventory: ["driftmoorShell" as const] }, { bank: [{ item: "driftmoorShell" as const, count: 1 }] }]) expect(notForSale("driftmoorShell", { questDone: true, ...has })?.label).toBe("Owned");
  });

  it("has one talisman for every element, worn as an amulet", () => {
    expect(TALISMAN_ITEMS.map((i) => TALISMANS[i]).sort()).toEqual([...ELEMENTS].sort());
    for (const item of TALISMAN_ITEMS) expect(equipmentSlotOf(item), item).toBe("amulet");
  });

  it("tells what the talismans do", () => {
    expect([wornEffect("waterTalisman"), wornEffect("fish"), useHint("waterTalisman"), wornEffect("fireTalisman"), useHint("fireTalisman"), wornEffect("natureTalisman")]).toEqual(["10% more water damage while you wear it", null, "Click to wear", "10% more fire damage while you wear it", "Click to wear", "10% more nature damage while you wear it"]);
  });
});
