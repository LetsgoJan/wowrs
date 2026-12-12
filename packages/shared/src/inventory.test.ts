import { describe, it, expect } from "vitest";
import { INVENTORY_COLUMNS, INVENTORY_SLOTS, addItem, countItem, emptyInventory, fillWithItem, freeSlots, parseCoins, parseInventory, removeAllOf, removeItem, replaceItem } from "./inventory";

describe("inventory", () => {
  it("has 28 slots in 4 columns of 7 rows", () => {
    expect(INVENTORY_SLOTS).toBe(28);
    expect(INVENTORY_SLOTS / INVENTORY_COLUMNS).toBe(7);
    expect(emptyInventory()).toEqual(Array(28).fill(null));
  });

  it("reads an inventory defensively", () => {
    expect(parseInventory(undefined)).toEqual(emptyInventory());
    expect(parseInventory(["banana", 3, null])).toEqual(emptyInventory());
    expect(parseInventory(Array(40).fill(null))).toHaveLength(28);
  });

  it("reads coins as a whole number of at least 0", () => {
    expect(parseCoins(224)).toBe(224);
    expect(parseCoins(12.7)).toBe(12);
    expect(parseCoins(-5)).toBe(0);
    expect(parseCoins("100")).toBe(0);
    expect(parseCoins(Infinity)).toBe(0);
  });
});

describe("inventory items", () => {
  const full = () => Array.from({ length: 28 }, () => "log" as const) as ReturnType<typeof emptyInventory>;

  it("adds an item in the first empty slot, and not when the inventory is full", () => {
    const inv = emptyInventory();
    inv[0] = "fish";
    expect(addItem(inv, "log")).toBe(true);
    expect(inv.slice(0, 3)).toEqual(["fish", "log", null]);
    const f = full();
    expect(addItem(f, "fish")).toBe(false);
    expect(countItem(f, "fish")).toBe(0);
  });

  it("counts items and empty slots", () => {
    const inv = emptyInventory();
    inv[3] = "log";
    inv[7] = "log";
    inv[9] = "fish";
    expect(countItem(inv, "log")).toBe(2);
    expect(freeSlots(inv)).toBe(25);
  });

  it("fills every empty slot with an item", () => {
    const inv = emptyInventory();
    inv[5] = "fish";
    expect(fillWithItem(inv, "malt")).toBe(27);
    expect(countItem(inv, "malt")).toBe(27);
    expect(inv[5]).toBe("fish");
  });

  it("removes one item, all of an item, or turns one into another in its slot", () => {
    const inv = emptyInventory();
    inv[2] = "rawMeat";
    inv[4] = "rawMeat";
    inv[6] = "fish";
    expect(replaceItem(inv, "rawMeat", "cookedMeat")).toBe(true);
    expect(inv[2]).toBe("cookedMeat");
    expect(removeItem(inv, "rawMeat")).toBe(true);
    expect(inv[4]).toBe(null);
    expect(removeItem(inv, "rawMeat")).toBe(false);
    expect(replaceItem(inv, "malt", "barrelOfAle")).toBe(false);
    inv[8] = "fish";
    expect(removeAllOf(inv, "fish")).toBe(2);
    expect(countItem(inv, "fish")).toBe(0);
  });

  it("keeps known items when reading a saved inventory", () => {
    expect(parseInventory(["log", "banana", "ironBar"]).slice(0, 3)).toEqual(["log", null, "ironBar"]);
  });
});
