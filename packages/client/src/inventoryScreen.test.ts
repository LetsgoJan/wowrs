import { describe, it, expect } from "vitest";
import { ELEMENTS, EQUIPMENT_SLOTS } from "@prymoris/shared";
import { InventoryScreen, SLOT_SIZE, coinsText, equipmentSlotAt, insideInventory, inventoryLayout, skillAt, slotAt, tabAt } from "./inventoryScreen";
import type { Rect } from "./rect";

describe("inventory screen", () => {
  it("starts open, closes and opens with each toggle, and is open again the next time in the game", () => {
    const screen = new InventoryScreen();
    expect(screen.open).toBe(true);
    screen.toggle();
    expect(screen.open).toBe(false);
    screen.toggle();
    expect(screen.open).toBe(true);
    screen.toggle();
    screen.reset();
    expect(screen.open).toBe(true);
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

describe("the views of the inventory screen", () => {
  const middle = (r: Rect) => [1280, 800, r.x + r.width / 2, r.y + r.height / 2] as const;

  it("keeps its view when it closes, and opens on the inventory for the shop and the bank", () => {
    const screen = new InventoryScreen();
    screen.toggle();
    screen.view = "skills";
    screen.toggle();
    screen.toggle();
    expect(screen.view).toBe("skills");
    screen.openInventory();
    expect([screen.open, screen.view]).toEqual([true, "inventory"]);
  });

  it("has a button for each view, and finds the equipment slots and skills under the mouse", () => {
    const { tabs, equipment, skills } = inventoryLayout(1280, 800);
    expect(tabs.map((r) => tabAt(...middle(r)))).toEqual(["inventory", "equipment", "skills"]);
    expect(equipment.map((r) => equipmentSlotAt(...middle(r)))).toEqual([...EQUIPMENT_SLOTS]);
    expect(skills.map((c) => skillAt(...middle(c.rect)))).toEqual(ELEMENTS.flatMap((element) => (["melee", "ranged", "magic"] as const).map((style) => ({ element, style }))));
    expect(skillAt(...middle(inventoryLayout(1280, 800).total))).toBe("total");
    expect([tabAt(1280, 800, 5, 5), equipmentSlotAt(1280, 800, 5, 5), skillAt(1280, 800, 5, 5)]).toEqual([null, null, null]);
  });

  it("fits everything in the panel, above the buttons, without overlap", () => {
    const { panel, tabs, slots, equipment, skills, total } = inventoryLayout(1280, 800);
    for (const rects of [slots, equipment, [...skills.map((c) => c.rect), total]]) {
      rects.forEach((r, i) => {
        expect(r.x).toBeGreaterThanOrEqual(panel.x);
        expect(r.x + r.width).toBeLessThanOrEqual(panel.x + panel.width);
        expect(r.y).toBeGreaterThanOrEqual(panel.y);
        expect(r.y + r.height).toBeLessThanOrEqual(tabs[0].y);
        // (a tiny margin against rounding: the cells of the skills are fractions of a pixel wide)
        const e = 1e-9;
        for (const o of rects.slice(i + 1)) expect(r.x + r.width <= o.x + e || o.x + o.width <= r.x + e || r.y + r.height <= o.y + e || o.y + o.height <= r.y + e).toBe(true);
      });
    }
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
