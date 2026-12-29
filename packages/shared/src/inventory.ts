import { ARMOUR_ITEMS, armourOf, type ArmourItem } from "./armour";
import type { Bank } from "./bank";
import { armourMade, isFused, type FusedItem } from "./fusion";
import type { Equipment } from "./equipment";

/** The inventory and the coin pouch (see Inventory and coins in docs/DESIGN.md). */

export const INVENTORY_SLOTS = 28;
/** The inventory screen shows the slots in this many columns (and 7 rows). */
export const INVENTORY_COLUMNS = 4;

/**
 * The kinds of items: what the jobs give, the raw items of the processing jobs (see Jobs in
 * docs/DESIGN.md), the articles of the Wizard's shop, the items of the quests and the elemental armour.
 */
export const ITEM_TYPES = [
  "fish",
  "log",
  "copperOre",
  "ironOre",
  "ironBar",
  "rawMeat",
  "cookedMeat",
  "burntMeat",
  "iceBlock",
  "malt",
  "barrelOfAle",
  "healthPotion",
  "teleportScroll",
  "gullLetter",
  "salvage",
  "driftmoorShell",
  "giantsRing",
  "waterTalisman",
  "fireTalisman",
  "natureTalisman",
  "iceTalisman",
  "airTalisman",
  "earthTalisman",
  "lavaTalisman",
  "tomeOfFire",
  "wardensShield",
  "heartwoodBow",
  "borrowedShell",
  "stormcallerStaff",
  "timeStopper",
  "ramheadMaul",
  "ragCoat",
  "hollowCrown",
  "crawlerBoots",
  "winterFeather",
  ...ARMOUR_ITEMS,
] as const;
export type PlainItem = (typeof ITEM_TYPES)[number] | ArmourItem;
/** Every item there can be: also fused armour, of which there is no list. */
export type ItemType = PlainItem | FusedItem;

/** Names of the items: one, and several (for messages like "You have no logs."). Fused armour is not in it: see itemName. */
export const ITEMS: Record<PlainItem, { name: string; plural: string }> = {
  fish: { name: "Fish", plural: "fish" },
  log: { name: "Log", plural: "logs" },
  copperOre: { name: "Copper ore", plural: "copper ore" },
  ironOre: { name: "Iron ore", plural: "iron ore" },
  ironBar: { name: "Iron bar", plural: "iron bars" },
  rawMeat: { name: "Raw meat", plural: "raw meat" },
  cookedMeat: { name: "Cooked meat", plural: "cooked meat" },
  burntMeat: { name: "Burnt meat", plural: "burnt meat" },
  iceBlock: { name: "Ice block", plural: "ice blocks" },
  malt: { name: "Malt", plural: "malt" },
  barrelOfAle: { name: "Barrel of ale", plural: "barrels of ale" },
  healthPotion: { name: "Health potion", plural: "health potions" },
  teleportScroll: { name: "Teleport scroll", plural: "teleport scrolls" },
  gullLetter: { name: "Unfinished letter", plural: "unfinished letters" },
  salvage: { name: "Crate of the Grey Gull", plural: "crates of the Grey Gull" },
  driftmoorShell: { name: "Driftmoor Shell", plural: "Driftmoor Shells" },
  giantsRing: { name: "Giant's Ring", plural: "Giant's Rings" },
  waterTalisman: { name: "Water Talisman", plural: "Water Talismans" },
  fireTalisman: { name: "Fire Talisman", plural: "Fire Talismans" },
  natureTalisman: { name: "Nature Talisman", plural: "Nature Talismans" },
  iceTalisman: { name: "Ice Talisman", plural: "Ice Talismans" },
  airTalisman: { name: "Air Talisman", plural: "Air Talismans" },
  earthTalisman: { name: "Earth Talisman", plural: "Earth Talismans" },
  lavaTalisman: { name: "Lava Talisman", plural: "Lava Talismans" },
  tomeOfFire: { name: "Tome of Fire", plural: "Tomes of Fire" },
  wardensShield: { name: "Warden's Shield", plural: "Warden's Shields" },
  heartwoodBow: { name: "Heartwood Bow", plural: "Heartwood Bows" },
  borrowedShell: { name: "Borrowed Shell", plural: "Borrowed Shells" },
  stormcallerStaff: { name: "Stormcaller Staff", plural: "Stormcaller Staffs" },
  timeStopper: { name: "Time Stopper", plural: "Time Stoppers" },
  ramheadMaul: { name: "Ramhead Maul", plural: "Ramhead Mauls" },
  ragCoat: { name: "Rag Coat", plural: "Rag Coats" },
  hollowCrown: { name: "Hollow Crown", plural: "Hollow Crowns" },
  crawlerBoots: { name: "Crawler Boots", plural: "Crawler Boots" },
  winterFeather: { name: "Winter Feather", plural: "Winter Feathers" },
  ...armourNames(),
};

/** "Fire Helmet" (plural "Fire Helmets"), "Fire Armour" ("pieces of Fire Armour"), "Fire Boots" ("Fire Boots"), ... */
function armourNames(): Record<ArmourItem, { name: string; plural: string }> {
  return Object.fromEntries(
    ARMOUR_ITEMS.map((item) => {
      const { element, piece } = armourOf(item)!;
      const name = `${element.charAt(0).toUpperCase()}${element.slice(1)} ${piece}`;
      return [item, { name, plural: piece === "Helmet" ? `${name}s` : piece === "Armour" ? `pieces of ${name}` : name }];
    }),
  ) as Record<ArmourItem, { name: string; plural: string }>;
}

/** The name of any item: "Fire Boots", "Fused Boots". */
export function itemName(item: ItemType): string {
  return isPlainItem(item) ? ITEMS[item].name : `Fused ${armourMade(item)?.piece ?? "armour"}`;
}

/** One entry per slot: the item in it, or null when it is empty. Always INVENTORY_SLOTS long. */
export type Inventory = (ItemType | null)[];

/** Is it an item, but not fused armour? */
export function isPlainItem(value: unknown): value is PlainItem {
  return (ITEM_TYPES as readonly unknown[]).includes(value);
}

export function isItemType(value: unknown): value is ItemType {
  return isPlainItem(value) || isFused(value);
}

export function emptyInventory(): Inventory {
  return Array.from({ length: INVENTORY_SLOTS }, () => null);
}

/** How many slots are empty. */
export function freeSlots(inventory: Inventory): number {
  return inventory.filter((slot) => slot === null).length;
}

/** How many of an item the inventory holds. */
export function countItem(inventory: Inventory, item: ItemType): number {
  return inventory.filter((slot) => slot === item).length;
}

/** Does a player have this item, in its inventory, worn or in its bank? */
export function ownsItem(item: ItemType, owner: { inventory?: Inventory; bank?: Bank | null; equipment?: Equipment }): boolean {
  return (owner.inventory?.includes(item) ?? false) || Object.values(owner.equipment ?? {}).includes(item) || (owner.bank?.some((s) => s?.item === item) ?? false);
}

/** Puts an item in the first empty slot; false (and nothing changes) when the inventory is full. */
export function addItem(inventory: Inventory, item: ItemType): boolean {
  const i = inventory.indexOf(null);
  if (i < 0) return false;
  inventory[i] = item;
  return true;
}

/** Fills every empty slot with an item; returns how many were added. */
export function fillWithItem(inventory: Inventory, item: ItemType): number {
  let added = 0;
  while (addItem(inventory, item)) added++;
  return added;
}

/** Takes one of an item out (the first one); false when there is none. */
export function removeItem(inventory: Inventory, item: ItemType): boolean {
  const i = inventory.indexOf(item);
  if (i < 0) return false;
  inventory[i] = null;
  return true;
}

/** Takes all of an item out; returns how many there were. */
export function removeAllOf(inventory: Inventory, item: ItemType): number {
  let removed = 0;
  inventory.forEach((slot, i) => {
    if (slot === item) {
      inventory[i] = null;
      removed++;
    }
  });
  return removed;
}

/** Turns one item into another, in the same slot (the first one); false when there is none. */
export function replaceItem(inventory: Inventory, from: ItemType, to: ItemType): boolean {
  const i = inventory.indexOf(from);
  if (i < 0) return false;
  inventory[i] = to;
  return true;
}

/** Moves what is in a slot (of an inventory or a bank) to another slot; what is there comes in its place. False when there is nothing to move. */
export function moveItem<T>(slots: (T | null)[], from: number, to: number): boolean {
  const item = slots[from];
  if (!item || from === to || slots[to] === undefined) return false;
  slots[from] = slots[to];
  slots[to] = item;
  return true;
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

/** What only the player itself is told: its coins, its inventory and what it wears. */
export interface PlayerPossessions {
  coins: number;
  inventory: Inventory;
  equipment: Equipment;
  /** Teleporting at a Wizard is unlocked (with a teleport scroll). */
  teleportUnlocked: boolean;
  /** The teleport scroll was bought (it can be bought only once, or again after dropping it unused). */
  scrollBought: boolean;
  /** The slots of its bank account, or null without one. */
  bank: Bank | null;
}
