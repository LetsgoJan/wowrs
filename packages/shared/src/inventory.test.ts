import { describe, it, expect } from "vitest";
import { INVENTORY_COLUMNS, INVENTORY_SLOTS, emptyInventory, parseCoins, parseInventory } from "./inventory";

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
