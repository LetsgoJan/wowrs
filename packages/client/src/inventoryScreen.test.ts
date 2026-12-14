import { describe, it, expect } from "vitest";
import { InventoryScreen, SLOT_SIZE, coinsText, insideInventory, inventoryLayout, slotAt } from "./inventoryScreen";

describe("inventory screen", () => {
  it("starts closed and opens and closes with each toggle", () => {
    const screen = new InventoryScreen();
    expect(screen.open).toBe(false);
    screen.toggle();
    expect(screen.open).toBe(true);
    screen.toggle();
    expect(screen.open).toBe(false);
    screen.toggle();
    screen.reset();
    expect(screen.open).toBe(false);
  });

  it("puts 28 slots in 4 columns and 7 rows, bottom right, below the coin pouch", () => {
    const { panel, slots, coin } = inventoryLayout(1280, 800);
    expect(slots).toHaveLength(28);
    expect(new Set(slots.map((s) => s.x)).size).toBe(4);
    expect(new Set(slots.map((s) => s.y)).size).toBe(7);
    expect(slots[1].x).toBeGreaterThan(slots[0].x); // row by row
    expect(slots[4].y).toBeGreaterThan(slots[0].y);
    for (const s of slots) {
      expect(s.width).toBe(SLOT_SIZE);
      expect(s.x).toBeGreaterThanOrEqual(panel.x);
      expect(s.x + s.width).toBeLessThanOrEqual(panel.x + panel.width);
      expect(s.y + s.height).toBeLessThanOrEqual(panel.y + panel.height);
      expect(s.y).toBeGreaterThan(coin.y);
    }
    expect(panel.x + panel.width).toBeLessThan(1280);
    expect(panel.y + panel.height).toBeLessThan(800);
    expect(panel.x).toBeGreaterThan(1280 / 2);
  });

  it("shows the coins with thousands separators", () => {
    expect(coinsText(0)).toBe("0");
    expect(coinsText(1234)).toBe("1,234");
    expect(coinsText(1234567)).toBe("1,234,567");
  });
});

describe("inventory slots under the mouse", () => {
  it("finds the slot under a point, and none between or outside the slots", () => {
    const { slots, panel } = inventoryLayout(1280, 800);
    expect(slotAt(1280, 800, slots[0].x + 1, slots[0].y + 1)).toBe(0);
    expect(slotAt(1280, 800, slots[5].x + SLOT_SIZE - 1, slots[5].y + SLOT_SIZE / 2)).toBe(5);
    expect(slotAt(1280, 800, slots[0].x + SLOT_SIZE + 1, slots[0].y + 1)).toBe(null); // in the gap
    expect(slotAt(1280, 800, panel.x - 5, panel.y + 100)).toBe(null);
    expect([insideInventory(1280, 800, panel.x + 5, panel.y + 5), insideInventory(1280, 800, panel.x - 5, panel.y + 100)]).toEqual([true, false]);
  });
});
