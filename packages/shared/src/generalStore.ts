import { tileCenter } from "./map";
import { armourPieces } from "./fusion";
import { type Inventory } from "./inventory";

/**
 * The General Store in the starter town (see General Store in docs/DESIGN.md): the Shopkeeper buys elemental armour
 * for coins. The server decides everything.
 */

export const SHOPKEEPER = "Shopkeeper";
/**
 * Where the Shopkeeper stands, on the map of the inside of the store (see Insides of houses in docs/DESIGN.md): behind
 * the counter.
 */
export const SHOPKEEPER_PLACE = { x: tileCenter(20), y: tileCenter(19), radius: 10 };
/** Selling works within this distance of the Shopkeeper (center to center), like the bank. */
export const STORE_RANGE = 50;
/** What the Shopkeeper pays for one piece of elemental armour; for fused armour this for every piece that went into it. */
export const ARMOUR_SELL_PRICE = 30;

export const STORE_NOTICES = {
  onlyArmour: "I only buy armour.",
  noArmour: "You have no armour to sell.",
} as const;

/** Can this item be sold in the store? */
export function sellable(item: string | null | undefined): boolean {
  return item != null && armourPieces(item) > 0;
}

/** What the Shopkeeper pays for this item (0: he does not buy it). */
export const sellPrice = (item: string): number => armourPieces(item) * ARMOUR_SELL_PRICE;

/** Sells the item in an inventory slot. Returns the coins it gave, or why not. */
export function sellSlot(inventory: Inventory, slot: number): { coins: number } | { notice: string } | null {
  const item = inventory[slot];
  if (!item) return null;
  if (!sellable(item)) return { notice: STORE_NOTICES.onlyArmour };
  inventory[slot] = null;
  return { coins: sellPrice(item) };
}

/** Sells every piece of armour in the inventory (not what is worn). Returns the coins it gave, or why not. */
export function sellAllArmour(inventory: Inventory): { coins: number } | { notice: string } {
  let coins = 0;
  for (let slot = 0; slot < inventory.length; slot++) {
    const item = inventory[slot];
    if (!item || !sellable(item)) continue;
    inventory[slot] = null;
    coins += sellPrice(item);
  }
  return coins > 0 ? { coins } : { notice: STORE_NOTICES.noArmour };
}
