import { describe, it, expect } from "vitest";
import { SHOP_ARTICLES, allStyles, emptyInventory, perElement, xpForLevel, type Equipment, type Inventory } from "@prymoris/shared";
import { inventoryLayout, type BagView } from "./inventoryScreen";
import { tooltipAt, tooltipPosition } from "./itemTooltip";
import { keys } from "./keyBindings";
import { shopLayout } from "./shopScreen";

const [W, H] = [1000, 800];
const bag = (view: BagView, inventory: Inventory = emptyInventory(), equipment: Equipment = {}) => ({
  view,
  possessions: { coins: 0, inventory, equipment, teleportUnlocked: false, scrollBought: false, bank: null },
  xp: allStyles(perElement(xpForLevel(5))),
});
const inside = (r: { x: number; y: number }) => ({ x: r.x + 5, y: r.y + 5 });

describe("the item tooltip", () => {
  it("tells what a click does while trading", () => {
    const inventory = emptyInventory();
    inventory[0] = inventory[1] = "healthPotion";
    const { slots } = inventoryLayout(W, H);
    const trading = { ...bag("inventory", inventory), offered: [1] };
    expect(tooltipAt(W, H, inside(slots[0]), false, trading)).toBe("Health potion: click to offer it");
    expect(tooltipAt(W, H, inside(slots[1]), false, trading)).toBe("Health potion: click to take it back");
  });

  it("describes the shop article under the mouse, only while the shop is open", () => {
    const { panel, rows } = shopLayout(W, H);
    rows.forEach((r, i) => expect(tooltipAt(W, H, inside(r), true, null)).toBe(keys.text(SHOP_ARTICLES[i].description)));
    expect(tooltipAt(W, H, inside(panel), true, null)).toBeNull(); // the title
    expect(tooltipAt(W, H, inside(rows[0]), false, null)).toBeNull();
  });

  it("names every item in the open inventory, and tells how to use a usable one", () => {
    const inventory = emptyInventory();
    inventory[0] = "healthPotion";
    inventory[1] = "teleportScroll";
    inventory[2] = "fish";
    inventory[4] = "waterTalisman";
    const { slots } = inventoryLayout(W, H);
    const at = (i: number) => tooltipAt(W, H, inside(slots[i]), false, bag("inventory", inventory));
    expect([at(0), at(1), at(2), at(3), at(4)]).toEqual(["Health potion: click to drink", "Teleport scroll: click to use", "Fish", null, "Water Talisman: 10% more water damage while you wear it. Click to wear"]);
    expect(tooltipAt(W, H, inside(slots[0]), false, null)).toBeNull();
  });

  it("with the forge open, tells that a click chooses armour or leaves it out", () => {
    const { slots } = inventoryLayout(W, H);
    const forging = { ...bag("inventory", ["fireHelmet", "iceHelmet", "fish"]), chosen: [1] };
    const at = (i: number) => tooltipAt(W, H, inside(slots[i]), false, forging);
    expect([at(0), at(1), at(2)]).toEqual(["Fire Helmet: +1 fire armour while you wear it. Click to choose it", "Ice Helmet: +1 ice armour while you wear it. Click to leave it out", "Fish"]);
  });

  it("with the General Store open, tells that a click sells armour, and nothing to click for other items", () => {
    const inventory = emptyInventory();
    inventory[0] = "fireHelmet";
    inventory[1] = "healthPotion";
    const { slots } = inventoryLayout(W, H);
    const at = (i: number) => tooltipAt(W, H, inside(slots[i]), false, bag("inventory", inventory), true);
    expect(at(0)).toBe("Fire Helmet: +1 fire armour while you wear it. Click to sell for 30 coins");
    expect(at(1)).toBe("Health potion");
    inventory[1] = "fusedBoots:nature2";
    expect(at(1)).toBe("Fused Boots: +2 nature armour while you wear it (made of 2 pieces). Click to sell for 60 coins");
  });

  it("names the buttons, worn items, empty equipment slots and skills", () => {
    const { tabs, equipment, skills, slots } = inventoryLayout(W, H);
    expect(tabs.map((t) => tooltipAt(W, H, inside(t), false, bag("skills")))).toEqual(["Inventory", "Equipment", "Skills"]);
    const worn = equipment.map((r) => tooltipAt(W, H, inside(r), false, bag("equipment", emptyInventory(), { ring: "giantsRing" })));
    expect([worn[0], worn.at(-1)]).toEqual(["Head", "Giant's Ring: the Giant leaves you alone while you wear it. Click to take off"]);
    const { armour } = inventoryLayout(W, H);
    expect(tooltipAt(W, H, inside(armour[0].rect), false, bag("equipment", emptyInventory(), { head: "fireHelmet", feet: "fireBoots" }))).toBe("Fire armour 2: 2% less damage from fire");
    const told = skills.map((c) => tooltipAt(W, H, inside(c.rect), false, bag("skills")));
    expect(told[0]).toMatch(/^Fire melee: level 5 \(0\/\d+ XP\)$/);
    expect(told[1]).toMatch(/^Fire ranged: level 5 /);
    expect(tooltipAt(W, H, inside(inventoryLayout(W, H).total), false, bag("skills"))).toBe("Total level: 105");
    // The slots of the inventory are only there on its own view.
    expect(tooltipAt(W, H, inside(slots[0]), false, bag("equipment", ["fish"]))).not.toBe("Fish");
  });

  it("stays on the screen: on the other side of the mouse near the right and bottom edge", () => {
    const box = { width: 100, height: 40 };
    expect(tooltipPosition(W, H, { x: 200, y: 200 }, box)).toEqual({ x: 214, y: 214 });
    expect(tooltipPosition(W, H, { x: 990, y: 790 }, box)).toEqual({ x: 876, y: 736 });
  });
});
