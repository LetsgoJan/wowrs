import { tileCenter } from "./map";
import { INVENTORY_SLOTS, isItemType, type Inventory, type ItemType } from "./inventory";

/**
 * The bank in the starter town (see Bank in docs/DESIGN.md): the Banker opens an account, which keeps
 * items safe in slots of its own. The server decides everything.
 */

export const BANKER = "Banker";
/**
 * Where the Banker stands, on the map of the inside of the bank (see Insides of houses in docs/DESIGN.md): behind the
 * counter, facing the door.
 */
export const BANKER_PLACE = { x: tileCenter(7), y: tileCenter(11), radius: 10 };
/** The bank window works within this distance of the Banker (center to center), like the Wizard's shop. */
export const BANK_RANGE = 50;

export const BANK_OPEN_COST = 500;
/** An account starts with this many slots, and every upgrade adds this many. */
export const BANK_SLOTS_STEP = INVENTORY_SLOTS;
/** What the first upgrade costs; every next one costs twice as much (see bankUpgradeCost). */
export const BANK_FIRST_UPGRADE_COST = 2000;
export const BANK_MAX_SLOTS = 5 * BANK_SLOTS_STEP;

export const BANK_FULL = "Your bank is full.";

/** A stack of one kind of item in a bank slot; there is no limit to how many. */
export interface BankStack {
  readonly item: ItemType;
  readonly count: number;
}

/**
 * The slots of a bank, each with its stack or null. Its length is the number of slots. Every kind of item is in at most
 * one slot. A stack never changes: another number of items is a new stack.
 */
export type Bank = (BankStack | null)[];

export function emptyBank(slots = BANK_SLOTS_STEP): Bank {
  return Array.from({ length: slots }, () => null);
}

/** Reads one slot: a stack, or only an item (saved before items stacked in the bank: one of it). */
export function parseBankStack(value: unknown): BankStack | null {
  if (isItemType(value)) return { item: value, count: 1 };
  if (typeof value !== "object" || value === null) return null;
  const { item, count } = value as Record<string, unknown>;
  return isItemType(item) && Number.isSafeInteger(count) && (count as number) > 0 ? { item, count: count as number } : null;
}

/**
 * Reads a saved bank defensively; null: no account. Its size is a whole number of steps, at most the maximum. The same
 * item in more slots becomes one stack, in the first of them.
 */
export function parseBank(value: unknown): Bank | null {
  if (!Array.isArray(value)) return null;
  const steps = Math.min(BANK_MAX_SLOTS / BANK_SLOTS_STEP, Math.max(1, Math.ceil(value.length / BANK_SLOTS_STEP)));
  const bank = emptyBank(steps * BANK_SLOTS_STEP);
  for (let i = 0; i < bank.length; i++) {
    const stack = parseBankStack(value[i]);
    if (stack) addToBank(bank, stack.item, stack.count, i);
  }
  return bank;
}

/**
 * Puts items in the bank: on the stack of that item, or else in slot `to` when that is free, or else in the first free
 * slot. False (and nothing changes) when there is no room.
 */
export function addToBank(bank: Bank, item: ItemType, count = 1, to?: number): boolean {
  const stack = bank.findIndex((s) => s?.item === item);
  const slot = stack >= 0 ? stack : to !== undefined && bank[to] === null ? to : bank.indexOf(null);
  if (slot < 0) return false;
  bank[slot] = { item, count: (bank[slot]?.count ?? 0) + count };
  return true;
}

/** Moves the item in an inventory slot to the bank (see addToBank). Returns why not, or null. */
export function deposit(inventory: Inventory, bank: Bank, slot: number, to?: number): string | null {
  const item = inventory[slot];
  if (!item) return null;
  if (!addToBank(bank, item, 1, to)) return BANK_FULL;
  inventory[slot] = null;
  return null;
}

/** Moves every item into the bank, as long as there is room. Returns why not all, or null. */
export function depositAll(inventory: Inventory, bank: Bank): string | null {
  let notice: string | null = null;
  // Also after one that does not fit: a later one may have a stack.
  for (let slot = 0; slot < inventory.length; slot++) notice = deposit(inventory, bank, slot) ?? notice;
  return notice;
}

/**
 * Takes one item of the stack in a bank slot, or as many as fit in the inventory (`all`). The first one goes to slot
 * `to` of the inventory when that is free, the others to the first free slots. Returns why none, or null.
 */
export function withdraw(inventory: Inventory, bank: Bank, slot: number, { to, all = false }: { to?: number; all?: boolean } = {}): string | null {
  const stack = bank[slot];
  if (!stack) return null;
  let left = stack.count;
  for (let wanted = all ? left : 1; wanted > 0; wanted--) {
    const free = left === stack.count && to !== undefined && inventory[to] === null ? to : inventory.indexOf(null);
    if (free < 0) break;
    inventory[free] = stack.item;
    left--;
  }
  if (left === stack.count) return "Your inventory is full.";
  bank[slot] = left > 0 ? { item: stack.item, count: left } : null;
  return null;
}

/** What the next upgrade costs for a bank with this many slots: twice as much as the one before it. */
export function bankUpgradeCost(slots: number): number {
  return BANK_FIRST_UPGRADE_COST * 2 ** (slots / BANK_SLOTS_STEP - 1);
}
