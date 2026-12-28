import { describe, it, expect } from "vitest";
import { ARMOUR_SELL_PRICE, STORE_NOTICES, sellAllArmour, sellSlot, sellable } from "./generalStore";
import { emptyInventory } from "./inventory";

describe("selling in the General Store", () => {
  it("only elemental armour can be sold, not the talismans, the Giant's Ring or other items", () => {
    expect(sellable("fireHelmet")).toBe(true);
    expect(sellable("waterBoots")).toBe(true);
    for (const item of ["waterTalisman", "fireTalisman", "giantsRing", "fish", "healthPotion", null]) expect(sellable(item), String(item)).toBe(false);
  });

  it("a slot of armour gives 30 coins and is empty after; anything else stays", () => {
    const inventory = emptyInventory();
    inventory[2] = "earthGloves";
    inventory[3] = "fish";
    expect(sellSlot(inventory, 2)).toEqual({ coins: ARMOUR_SELL_PRICE });
    expect(inventory[2]).toBeNull();
    expect(sellSlot(inventory, 3)).toEqual({ notice: STORE_NOTICES.onlyArmour });
    expect(inventory[3]).toBe("fish");
    expect(sellSlot(inventory, 5)).toBeNull();
  });

  it("fused armour gives 30 coins for every piece that went into it", () => {
    const inventory = emptyInventory();
    inventory[0] = "fusedBoots:lava2,nature3";
    inventory[1] = "fireHelmet";
    expect(sellSlot([...inventory], 0)).toEqual({ coins: 5 * ARMOUR_SELL_PRICE });
    expect(sellAllArmour(inventory)).toEqual({ coins: 6 * ARMOUR_SELL_PRICE });
  });

  it("selling all armour sells every piece in the inventory, 30 coins each", () => {
    const inventory = emptyInventory();
    inventory[0] = "fireHelmet";
    inventory[1] = "fish";
    inventory[7] = "fireArmour";
    inventory[20] = "waterTalisman";
    expect(sellAllArmour(inventory)).toEqual({ coins: 2 * ARMOUR_SELL_PRICE });
    expect(inventory.filter((i) => i !== null)).toEqual(["fish", "waterTalisman"]);
    expect(sellAllArmour(inventory)).toEqual({ notice: STORE_NOTICES.noArmour });
  });
});
