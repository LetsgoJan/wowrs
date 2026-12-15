import { tileCenter } from "./map";
import { INVENTORY_SLOTS, isItemType, type Inventory, type ItemType } from "./inventory";
import { UNDROPPABLE_ITEMS } from "./shop";

/**
 * The bank in the starter town (see Bank in docs/DESIGN.md): the Banker opens an account, which keeps
 * items safe in slots of its own. The server decides everything.
 */

export const BANKER = "Banker";
/** Where the Banker stands: in front of the door of the bank, on the east side of the square. */
export const BANKER_PLACE = { x: tileCenter(794), y: tileCenter(705), radius: 10 };
/** Where the name of the bank is shown: on its roof, east of the door. */
export const BANK_SIGN = { x: tileCenter(807), y: tileCenter(705) };
/** The bank window works within this distance of the Banker (center to center), like the Wizard's shop. */
export const BANK_RANGE = 50;

export const BANK_OPEN_COST = 500;
/** An account starts with this many slots, and every upgrade adds this many. */
export const BANK_SLOTS_STEP = INVENTORY_SLOTS;
export const BANK_UPGRADE_COST = 2000;
export const BANK_MAX_SLOTS = 5 * BANK_SLOTS_STEP;

export const BANK_FULL = "Your bank is full.";
export const NOT_BANKABLE = "This stays in your inventory.";

/** The slots of a bank, each with its item or null. Its length is the number of slots. */
export type Bank = (ItemType | null)[];

/** The teleport scroll and the items of the quests stay in the inventory: the game looks for them there. */
export function isBankable(item: ItemType): boolean {
  return !UNDROPPABLE_ITEMS.includes(item);
}

export function emptyBank(slots = BANK_SLOTS_STEP): Bank {
  return Array.from({ length: slots }, () => null);
}

/** Reads a saved bank defensively; null: no account. Its size is a whole number of steps, at most the maximum. */
export function parseBank(value: unknown): Bank | null {
  if (!Array.isArray(value)) return null;
  const steps = Math.min(BANK_MAX_SLOTS / BANK_SLOTS_STEP, Math.max(1, Math.ceil(value.length / BANK_SLOTS_STEP)));
  return Array.from({ length: steps * BANK_SLOTS_STEP }, (_, i) => (isItemType(value[i]) ? value[i] : null));
}

/** Moves the item in an inventory slot to the first free slot of the bank. Returns why not, or null. */
export function deposit(inventory: Inventory, bank: Bank, slot: number): string | null {
  const item = inventory[slot];
  if (!item) return null;
  if (!isBankable(item)) return NOT_BANKABLE;
  const free = bank.indexOf(null);
  if (free < 0) return BANK_FULL;
  bank[free] = item;
  inventory[slot] = null;
  return null;
}

/** Moves every item that may go into the bank there, as long as there is room. Returns why not all, or null. */
export function depositAll(inventory: Inventory, bank: Bank): string | null {
  for (let slot = 0; slot < inventory.length; slot++) {
    const item = inventory[slot];
    if (item && isBankable(item) && deposit(inventory, bank, slot) === BANK_FULL) return BANK_FULL;
  }
  return null;
}

/** Moves the item in a bank slot to the first free slot of the inventory. Returns why not, or null. */
export function withdraw(inventory: Inventory, bank: Bank, slot: number): string | null {
  const item = bank[slot];
  if (!item) return null;
  const free = inventory.indexOf(null);
  if (free < 0) return "Your inventory is full.";
  inventory[free] = item;
  bank[slot] = null;
  return null;
}

/** The text of the button to buy more slots. */
export const BANK_UPGRADE_TEXT = `Buy ${BANK_SLOTS_STEP} more slots (${BANK_UPGRADE_COST.toLocaleString("en-US")} coins)`;
