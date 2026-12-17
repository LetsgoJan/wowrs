import { describe, it, expect } from "vitest";
import { SHOP_ARTICLES, emptyInventory } from "@wowrs/shared";
import { inventoryLayout } from "./inventoryScreen";
import { tooltipAt, tooltipPosition } from "./itemTooltip";
import { shopLayout } from "./shopScreen";

const [W, H] = [1000, 800];
const inside = (r: { x: number; y: number }) => ({ x: r.x + 5, y: r.y + 5 });

describe("the item tooltip", () => {
  it("describes the shop article under the mouse, only while the shop is open", () => {
    const { panel, rows } = shopLayout(W, H);
    rows.forEach((r, i) => expect(tooltipAt(W, H, inside(r), true, null)).toBe(SHOP_ARTICLES[i].description));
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
    const at = (i: number) => tooltipAt(W, H, inside(slots[i]), false, inventory);
    expect([at(0), at(1), at(2), at(3), at(4)]).toEqual(["Health potion: click to drink", "Teleport scroll: click to use", "Fish", null, "Water Talisman: 10% more water damage while you carry it"]);
    expect(tooltipAt(W, H, inside(slots[0]), false, null)).toBeNull();
  });

  it("stays on the screen: on the other side of the mouse near the right and bottom edge", () => {
    const box = { width: 100, height: 40 };
    expect(tooltipPosition(W, H, { x: 200, y: 200 }, box)).toEqual({ x: 214, y: 214 });
    expect(tooltipPosition(W, H, { x: 990, y: 790 }, box)).toEqual({ x: 876, y: 736 });
  });
});
