import { describe, it, expect } from "vitest";
import { emptyBank, emptyInventory } from "@prymoris/shared";
import { DRAG_DISTANCE, InventoryDrag, type ItemPlace } from "./inventoryDrag";

const bag = (slot: number): ItemPlace => ({ in: "inventory", slot });
const bank = (slot: number): ItemPlace => ({ in: "bank", slot });

function pressed(from = bag(3)) {
  const slots = { inventory: emptyInventory(), bank: emptyBank() };
  slots.inventory[3] = "log";
  slots.inventory[4] = "fish";
  slots.bank[3] = { item: "log", count: 12 };
  const drag = new InventoryDrag();
  drag.press(from, "log", { x: 100, y: 100 });
  return { drag, slots };
}

describe.each([["inventory", bag], ["bank", bank]] as const)("dragging items from the %s", (_name, own) => {
  it("is a click when the mouse hardly moves", () => {
    const { drag, slots } = pressed(own(3));
    drag.move({ x: 100 + DRAG_DISTANCE - 1, y: 100 });
    expect(drag.dragged(slots)).toBeNull();
    expect(drag.release(slots, own(3))).toEqual({ type: "click", at: own(3) });
    expect(drag.release(slots, own(3))).toBeNull(); // only once
  });

  it("moves the item to the slot under the mouse, empty or not, in the inventory or the bank", () => {
    for (const to of [bag(4), bag(20), bank(4), bank(20)]) {
      const { drag, slots } = pressed(own(3));
      drag.move({ x: 150, y: 100 });
      expect(drag.dragged(slots)).toEqual({ from: own(3), item: "log", x: 150, y: 100 });
      expect(drag.release(slots, to)).toEqual({ type: "move", from: own(3), to });
      expect(drag.dragged(slots)).toBeNull();
    }
  });

  it("does nothing when let go outside the slots, or back on its own slot (also not a click)", () => {
    for (const over of [null, own(3)]) {
      const { drag, slots } = pressed(own(3));
      drag.move({ x: 150, y: 100 });
      drag.move({ x: 101, y: 100 });
      expect(drag.dragged(slots)).not.toBeNull();
      expect(drag.release(slots, over)).toBeNull();
    }
  });

  it("does nothing when the item left its slot in the meantime, or after cancelling", () => {
    const { drag, slots } = pressed(own(3));
    drag.move({ x: 150, y: 100 });
    slots.inventory[3] = slots.bank[3] = null;
    expect(drag.dragged(slots)).toBeNull();
    expect(drag.release(slots, own(5))).toBeNull();
    const other = pressed(own(3));
    other.drag.cancel();
    expect(other.drag.release(other.slots, own(3))).toBeNull();
  });
});

describe("dragging items", () => {
  it("the slot with the same number of the other one is another slot", () => {
    const { drag, slots } = pressed();
    drag.move({ x: 150, y: 100 });
    expect(drag.release(slots, bank(3))).toEqual({ type: "move", from: bag(3), to: bank(3) });
  });

  it("from the bank stops when its window closes", () => {
    const { drag, slots } = pressed(bank(3));
    drag.move({ x: 150, y: 100 });
    expect(drag.dragged({ ...slots, bank: null })).toBeNull();
    expect(drag.release({ ...slots, bank: null }, bag(9))).toBeNull();
  });

  it("only reacts to the button it was pressed with", () => {
    const { drag, slots } = pressed();
    expect(drag.release(slots, bag(3), 2)).toBeNull();
    expect(drag.release(slots, bag(3))).toEqual({ type: "click", at: bag(3) });
  });
});
