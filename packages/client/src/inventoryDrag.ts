import type { Inventory, ItemType } from "@wowrs/shared";

/** How far (pixels) the mouse moves with the button held before a press on an item is a drag and not a click. */
export const DRAG_DISTANCE = 8;

export interface Point {
  x: number;
  y: number;
}

/** The item that is being dragged: from which slot, and where the mouse is. */
export interface DraggedItem extends Point {
  slot: number;
}

/** What letting go of the button does: a click on the slot, or moving its item to another slot. */
export type DragResult = { type: "click"; slot: number } | { type: "move"; from: number; to: number };

/**
 * Pressing the mouse button on an item in the inventory: letting go at the same place is a click, letting go after
 * moving the mouse drags the item to the slot under it (and does nothing on its own slot or outside the slots).
 */
export class InventoryDrag {
  private pressed: { slot: number; item: ItemType; start: Point; button: number } | null = null;
  private at: Point | null = null;

  press(slot: number, item: ItemType, start: Point, button = 0): void {
    this.pressed = { slot, item, start, button };
    this.at = null;
  }

  /** The mouse moved. */
  move(to: Point): void {
    if (!this.pressed) return;
    const { start } = this.pressed;
    if (this.at || Math.hypot(to.x - start.x, to.y - start.y) >= DRAG_DISTANCE) this.at = to;
  }

  /** The item being dragged now, or null; none when its item left the slot in the meantime. */
  dragged(inventory: Inventory): DraggedItem | null {
    if (!this.pressed || !this.at || inventory[this.pressed.slot] !== this.pressed.item) return null;
    return { slot: this.pressed.slot, ...this.at };
  }

  /** The button is let go over this slot (null: not over a slot). Null: nothing happens. */
  release(inventory: Inventory, over: number | null, button = 0): DragResult | null {
    if (!this.pressed || this.pressed.button !== button) return null;
    const { slot, item } = this.pressed;
    const wasDragged = this.at !== null;
    this.cancel();
    if (inventory[slot] !== item) return null;
    if (!wasDragged) return { type: "click", slot };
    return over === null || over === slot ? null : { type: "move", from: slot, to: over };
  }

  cancel(): void {
    this.pressed = null;
    this.at = null;
  }
}
