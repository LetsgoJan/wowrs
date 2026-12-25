import type { Bank, Inventory, ItemType } from "@prymoris/shared";

/** How far (pixels) the mouse moves with the button held before a press on an item is a drag and not a click. */
export const DRAG_DISTANCE = 8;

export interface Point {
  x: number;
  y: number;
}

/** A slot of the inventory or of the bank. */
export interface ItemPlace {
  in: "inventory" | "bank";
  slot: number;
}

/** What is in the slots now; without a bank while its window is closed. */
export interface ItemSlots {
  inventory: Inventory;
  bank?: Bank | null;
}

/** The item that is being dragged: from which slot, and where the mouse is. */
export interface DraggedItem extends Point {
  from: ItemPlace;
  item: ItemType;
}

/** What letting go of the button does: a click on the slot, or moving its item to another slot. */
export type DragResult = { type: "click"; at: ItemPlace } | { type: "move"; from: ItemPlace; to: ItemPlace };

const itemIn = (slots: ItemSlots, place: ItemPlace): ItemType | null =>
  (place.in === "bank" ? slots.bank?.[place.slot]?.item : slots.inventory[place.slot]) ?? null;

/**
 * Pressing the mouse button on an item in the inventory or the bank: letting go at the same place is a click, letting go
 * after moving the mouse drags the item to the slot under it (and does nothing on its own slot or outside the slots).
 */
export class InventoryDrag {
  private pressed: { from: ItemPlace; item: ItemType; start: Point; button: number } | null = null;
  private at: Point | null = null;

  press(from: ItemPlace, item: ItemType, start: Point, button = 0): void {
    this.pressed = { from, item, start, button };
    this.at = null;
  }

  /** The mouse moved. */
  move(to: Point): void {
    if (!this.pressed) return;
    const { start } = this.pressed;
    if (this.at || Math.hypot(to.x - start.x, to.y - start.y) >= DRAG_DISTANCE) this.at = to;
  }

  /** The item being dragged now, or null; none when its item left the slot in the meantime. */
  dragged(slots: ItemSlots): DraggedItem | null {
    if (!this.pressed || !this.at) return null;
    const { from, item } = this.pressed;
    return itemIn(slots, from) === item ? { from, item, ...this.at } : null;
  }

  /** The button is let go over this slot (null: not over a slot). Null: nothing happens. */
  release(slots: ItemSlots, over: ItemPlace | null, button = 0): DragResult | null {
    if (!this.pressed || this.pressed.button !== button) return null;
    const { from, item } = this.pressed;
    const wasDragged = this.at !== null;
    this.cancel();
    if (itemIn(slots, from) !== item) return null;
    if (!wasDragged) return { type: "click", at: from };
    return over === null || (over.in === from.in && over.slot === from.slot) ? null : { type: "move", from, to: over };
  }

  cancel(): void {
    this.pressed = null;
    this.at = null;
  }
}
