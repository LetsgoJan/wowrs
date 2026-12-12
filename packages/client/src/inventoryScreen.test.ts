import { describe, it, expect } from "vitest";
import { InventoryScreen, SLOT_SIZE, coinsText, inventoryLayout } from "./inventoryScreen";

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
