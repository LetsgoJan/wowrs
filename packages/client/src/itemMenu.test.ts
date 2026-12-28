import { describe, expect, it } from "vitest";
import { SHOP_ARTICLES } from "@prymoris/shared";
import { articleMenu, bankMenu, inventoryMenu, menuPosition, wornMenu, type ItemMenu } from "./itemMenu";

const labels = (menu: ItemMenu) => menu.choices.map((c) => c.label);
const JUST = { bank: false, store: false, offered: null };

describe("the menu of an item on a touch screen", () => {
  it("offers what a click does, and to drop the item", () => {
    const potion = inventoryMenu("healthPotion", 3, JUST);
    expect(potion.choices).toEqual([
      { label: "Drink", message: { type: "useItem", slot: 3 } },
      { label: "Drop", message: { type: "dropItem", slot: 3 } },
    ]);
    expect(potion.tap).toBe(true);
    const talisman = inventoryMenu("waterTalisman", 0, JUST);
    expect(talisman.text).toBe("10% more water damage while you wear it.");
    expect(labels(talisman)).toEqual(["Wear", "Drop"]);
    const fish = inventoryMenu("fish", 0, JUST);
    expect(labels(fish)).toEqual(["Drop"]);
    expect(fish.tap).toBe(false);
  });

  it("puts it in the bank or sells it while those are open", () => {
    expect(labels(inventoryMenu("fish", 0, { ...JUST, bank: true }))).toEqual(["Put in the bank", "Drop"]);
    expect(labels(inventoryMenu("fireHelmet", 0, { ...JUST, store: true }))).toEqual(["Sell for 30 coins", "Drop"]);
    expect(labels(inventoryMenu("healthPotion", 0, { ...JUST, store: true }))).toEqual(["Drop"]);
  });

  it("only taps armour with the forge open", () => {
    expect(inventoryMenu("fireHelmet", 0, { ...JUST, forge: true })).toMatchObject({ tap: true, choices: [{ label: "Drop" }] });
    expect(inventoryMenu("healthPotion", 0, { ...JUST, forge: true }).tap).toBe(false);
  });

  it("only offers it while trading", () => {
    expect(labels(inventoryMenu("fish", 0, { ...JUST, offered: [] }))).toEqual(["Offer"]);
    expect(labels(inventoryMenu("fish", 0, { ...JUST, offered: [0] }))).toEqual(["Take it back"]);
    expect(inventoryMenu("fish", 0, { ...JUST, offered: [] }).drag).toBe(false);
  });

  it("takes one or as many as fit out of the bank", () => {
    const menu = bankMenu({ item: "fish", count: 1234 }, 5);
    expect(menu.title).toBe("Fish (1,234)");
    expect(menu.choices).toEqual([
      { label: "Take one", message: { type: "bankWithdraw", slot: 5, all: false } },
      { label: "Take as many as fit", message: { type: "bankWithdraw", slot: 5, all: true } },
    ]);
    expect(labels(bankMenu({ item: "log", count: 1 }, 5))).toEqual(["Take"]);
  });

  it("takes off a worn item", () => {
    expect(wornMenu("giantsRing", "ring").choices).toEqual([{ label: "Take off", message: { type: "unequip", slot: "ring" } }]);
  });

  it("tells about an article without naming a key, and buys it when it is for sale", () => {
    for (const article of SHOP_ARTICLES) expect(articleMenu(article, null).text).not.toContain("{");
    expect(labels(articleMenu(SHOP_ARTICLES[1], null))).toEqual(["Buy for 1,000 coins"]);
    expect(articleMenu(SHOP_ARTICLES[1], "Sold")).toMatchObject({ choices: [], tap: false });
  });

  it("is left of the finger, and stays on the screen", () => {
    const screen = { width: 800, height: 400 };
    const box = { width: 200, height: 150 };
    expect(menuPosition(screen, { x: 600, y: 200 }, box)).toEqual({ x: 384, y: 125 });
    expect(menuPosition(screen, { x: 50, y: 10 }, box)).toEqual({ x: 66, y: 6 });
    expect(menuPosition(screen, { x: 600, y: 390 }, box).y).toBe(244);
  });
});
