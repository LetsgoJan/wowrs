/** The inventory and the coin pouch (see Inventory and coins in docs/DESIGN.md). */

export const INVENTORY_SLOTS = 28;
/** The inventory screen shows the slots in this many columns (and 7 rows). */
export const INVENTORY_COLUMNS = 4;

/** The kinds of items. There are none yet: the jobs only give coins for now. */
export const ITEM_TYPES = [] as const;
export type ItemType = (typeof ITEM_TYPES)[number];

/** One entry per slot: the item in it, or null when it is empty. Always INVENTORY_SLOTS long. */
export type Inventory = (ItemType | null)[];

export function isItemType(value: unknown): value is ItemType {
  return (ITEM_TYPES as readonly unknown[]).includes(value);
}

export function emptyInventory(): Inventory {
  return Array.from({ length: INVENTORY_SLOTS }, () => null);
}

/** Reads an inventory defensively: unknown items become empty slots; always INVENTORY_SLOTS long. */
export function parseInventory(value: unknown): Inventory {
  const raw = Array.isArray(value) ? value : [];
  return Array.from({ length: INVENTORY_SLOTS }, (_, i) => (isItemType(raw[i]) ? raw[i] : null));
}

/** Reads a number of coins defensively: a whole number, at least 0. */
export function parseCoins(value: unknown): number {
  return typeof value === "number" && Number.isFinite(value) && value > 0 ? Math.floor(value) : 0;
}

/** What only the player itself is told: its coins and its inventory. */
export interface PlayerPossessions {
  coins: number;
  inventory: Inventory;
}
