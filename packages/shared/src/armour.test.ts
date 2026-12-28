import { describe, it, expect } from "vitest";
import { ARMOUR_ITEMS, ARMOUR_DROP_LEVELS, armourDamageFactor, armourDropCount, armourOf, armourPercentText } from "./armour";
import { ELEMENTS } from "./elements";
import { equip, equipmentSlotOf, parseEquipment } from "./equipment";
import { wornArmour } from "./fusion";
import { ITEMS, emptyInventory, isItemType } from "./inventory";
import { useHint, wornEffect } from "./shop";

describe("elemental armour", () => {
  it("is a helmet, armour, leggings, gloves and boots for every element, each item once", () => {
    expect(ARMOUR_ITEMS).toHaveLength(ELEMENTS.length * 5);
    expect(new Set(ARMOUR_ITEMS).size).toBe(ARMOUR_ITEMS.length);
    for (const item of ARMOUR_ITEMS) expect(isItemType(item)).toBe(true);
    expect((["fireHelmet", "fireArmour", "fireLeggings", "fireGloves", "fireBoots"] as const).map((i) => equipmentSlotOf(i))).toEqual(["head", "chest", "legs", "hands", "feet"]);
    expect(armourOf("airGloves")).toEqual({ element: "air", piece: "Gloves", slot: "hands" });
    expect(armourOf("fireTalisman")).toBeUndefined();
  });

  it("has names, and a tooltip that says what it does", () => {
    expect(ITEMS.iceHelmet).toEqual({ name: "Ice Helmet", plural: "Ice Helmets" });
    expect(ITEMS.lavaArmour).toEqual({ name: "Lava Armour", plural: "pieces of Lava Armour" });
    expect(ITEMS.natureBoots).toEqual({ name: "Nature Boots", plural: "Nature Boots" });
    expect(wornEffect("waterLeggings")).toBe("+1 water armour while you wear it");
    expect(useHint("waterLeggings")).toBe("Click to wear");
  });

  it("is worn in its own slot, and read back from a save only there", () => {
    const inventory = emptyInventory();
    inventory[0] = "earthBoots";
    const equipment = {};
    expect(equip(inventory, equipment, 0)).toBe(true);
    expect(equipment).toEqual({ feet: "earthBoots" });
    expect(parseEquipment({ feet: "earthBoots", head: "earthBoots" })).toEqual({ feet: "earthBoots" });
  });

  it("gives 1 armour per worn piece against its own element only", () => {
    const worn = ["fireHelmet", "fireArmour", "fireBoots", "iceGloves", "fireTalisman", undefined];
    expect(wornArmour(worn, "fire")).toBe(3);
    expect(wornArmour(worn, "ice")).toBe(1);
    expect(wornArmour(worn, "water")).toBe(0);
    expect(wornArmour(["waterHelmet", "waterArmour", "waterLeggings", "waterGloves", "waterBoots"], "water")).toBe(5);
  });

  it("takes off damage as 100 / (100 + armour): each point is worth the same, and it never gets to 0", () => {
    expect([0, 50, 100, 300].map(armourDamageFactor)).toEqual([1, 100 / 150, 0.5, 0.25]);
    const lasts = (armour: number) => 1 / armourDamageFactor(armour);
    for (const armour of [0, 10, 100, 1000]) expect(lasts(armour + 1) - lasts(armour)).toBeCloseTo(0.01);
    expect([1, 5, 25, 50, 100].map(armourPercentText)).toEqual(["1%", "4.8%", "20%", "33%", "50%"]);
  });

  it("drops with a chance of level / 500: 1 in 100 at level 5, 1 in 10 at level 50, always at level 500", () => {
    expect(ARMOUR_DROP_LEVELS).toBe(500);
    expect([armourDropCount(5, 0.0099), armourDropCount(5, 0.01)]).toEqual([1, 0]);
    expect([armourDropCount(50, 0.0999), armourDropCount(50, 0.1)]).toEqual([1, 0]);
    expect([armourDropCount(500, 0), armourDropCount(500, 0.9999)]).toEqual([1, 1]);
  });

  it("drops more than one piece above level 500", () => {
    expect([armourDropCount(750, 0.4999), armourDropCount(750, 0.5)]).toEqual([2, 1]);
    expect(armourDropCount(1000, 0.9999)).toBe(2);
  });
});
