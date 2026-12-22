import { describe, it, expect } from "vitest";
import { emptyInventory } from "@wowrs/shared";
import { DRAG_DISTANCE, InventoryDrag } from "./inventoryDrag";

function pressed() {
  const inventory = emptyInventory();
  inventory[3] = "log";
  inventory[4] = "fish";
  const drag = new InventoryDrag();
  drag.press(3, "log", { x: 100, y: 100 });
  return { drag, inventory };
}

describe("dragging items in the inventory", () => {
  it("is a click when the mouse hardly moves", () => {
    const { drag, inventory } = pressed();
    drag.move({ x: 100 + DRAG_DISTANCE - 1, y: 100 });
    expect(drag.dragged(inventory)).toBeNull();
    expect(drag.release(inventory, 3)).toEqual({ type: "click", slot: 3 });
    expect(drag.release(inventory, 3)).toBeNull(); // only once
  });

  it("moves the item to the slot under the mouse, empty or not", () => {
    for (const to of [4, 20]) {
      const { drag, inventory } = pressed();
      drag.move({ x: 150, y: 100 });
      expect(drag.dragged(inventory)).toEqual({ slot: 3, x: 150, y: 100 });
      expect(drag.release(inventory, to)).toEqual({ type: "move", from: 3, to });
      expect(drag.dragged(inventory)).toBeNull();
    }
  });

  it("does nothing when let go outside the slots, or back on its own slot (also not a click)", () => {
    for (const over of [null, 3]) {
      const { drag, inventory } = pressed();
      drag.move({ x: 150, y: 100 });
      drag.move({ x: 101, y: 100 });
      expect(drag.dragged(inventory)).not.toBeNull();
      expect(drag.release(inventory, over)).toBeNull();
    }
  });

  it("does nothing when the item left its slot in the meantime, or after cancelling", () => {
    const { drag, inventory } = pressed();
    drag.move({ x: 150, y: 100 });
    inventory[3] = null;
    expect(drag.dragged(inventory)).toBeNull();
    expect(drag.release(inventory, 5)).toBeNull();
    const other = pressed();
    other.drag.cancel();
    expect(other.drag.release(other.inventory, 3)).toBeNull();
  });

  it("only reacts to the button it was pressed with", () => {
    const { drag, inventory } = pressed();
    expect(drag.release(inventory, 3, 2)).toBeNull();
    expect(drag.release(inventory, 3)).toEqual({ type: "click", slot: 3 });
  });
});
