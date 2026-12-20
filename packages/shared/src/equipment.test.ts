import { describe, expect, it } from "vitest";
import { equip, equipmentSlotOf, parseEquipment, unequip, wears, type Equipment } from "./equipment";
import { emptyInventory, ownsItem } from "./inventory";
import { parseClientMessage } from "./protocol";

describe("equipment", () => {
  it("only the talismans and the ring can be worn", () => {
    expect([equipmentSlotOf("waterTalisman"), equipmentSlotOf("fireTalisman"), equipmentSlotOf("giantsRing"), equipmentSlotOf("fish")]).toEqual(["amulet", "amulet", "ring", null]);
  });

  it("putting something on frees its inventory slot, or swaps it with what was worn there", () => {
    const inventory = emptyInventory();
    const equipment: Equipment = {};
    inventory[3] = "giantsRing";
    inventory[4] = "fish";
    expect([equip(inventory, equipment, 3), equip(inventory, equipment, 4), equip(inventory, equipment, 9)]).toEqual([true, false, false]);
    expect([inventory[3], inventory[4], equipment]).toEqual([null, "fish", { ring: "giantsRing" }]);
    expect([wears("giantsRing", equipment), wears("waterTalisman", equipment), wears("giantsRing", undefined)]).toEqual([true, false, false]);
    inventory[5] = "giantsRing";
    equip(inventory, equipment, 5);
    expect([inventory[5], equipment.ring]).toEqual(["giantsRing", "giantsRing"]);
  });

  it("taking something off needs a free inventory slot", () => {
    const equipment: Equipment = { ring: "giantsRing" };
    const full = emptyInventory().map(() => "fish" as const);
    expect(unequip(full, equipment, "ring")).toBe("Your inventory is full.");
    expect(equipment.ring).toBe("giantsRing");
    const inventory = emptyInventory();
    expect([unequip(inventory, equipment, "ring"), unequip(inventory, equipment, "head")]).toEqual([null, null]);
    expect([inventory[0], equipment]).toEqual(["giantsRing", {}]);
  });

  it("a worn item counts as owned", () => {
    expect([ownsItem("giantsRing", { equipment: { ring: "giantsRing" } }), ownsItem("giantsRing", { equipment: {} })]).toEqual([true, false]);
  });

  it("is read without items that are not worn there", () => {
    expect(parseEquipment({ ring: "giantsRing", head: "giantsRing", amulet: "fish", tail: "waterTalisman" })).toEqual({ ring: "giantsRing" });
    for (const wrong of [null, undefined, "ring", []]) expect(parseEquipment(wrong)).toEqual({});
  });

  it("the message to take something off names an equipment slot", () => {
    expect(parseClientMessage('{"type":"unequip","slot":"ring"}')).toEqual({ type: "unequip", slot: "ring" });
    for (const slot of ['"tail"', "0", "null"]) expect(parseClientMessage(`{"type":"unequip","slot":${slot}}`)).toBeNull();
  });
});
