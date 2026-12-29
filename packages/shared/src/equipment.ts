import { armourMade } from "./fusion";
import { isItemType, type Inventory, type ItemType } from "./inventory";

/** What a player wears (see Equipment in docs/DESIGN.md). Worn items do not take an inventory slot. */

export const EQUIPMENT_SLOTS = ["head", "amulet", "weapon", "chest", "shield", "legs", "hands", "feet", "ring"] as const;
export type EquipmentSlot = (typeof EQUIPMENT_SLOTS)[number];

/** The worn item per slot; a slot without one is not there. */
export type Equipment = Partial<Record<EquipmentSlot, ItemType>>;

/** The items that can be worn, with their slot. */
const WEARABLE: Partial<Record<string, EquipmentSlot>> = {
  waterTalisman: "amulet",
  fireTalisman: "amulet",
  natureTalisman: "amulet",
  iceTalisman: "amulet",
  airTalisman: "amulet",
  earthTalisman: "amulet",
  lavaTalisman: "amulet",
  giantsRing: "ring",
  tomeOfFire: "shield",
  wardensShield: "shield",
  heartwoodBow: "weapon",
  borrowedShell: "chest",
  stormcallerStaff: "weapon",
  timeStopper: "ring",
  ramheadMaul: "weapon",
  ragCoat: "chest",
  hollowCrown: "head",
  crawlerBoots: "feet",
  winterFeather: "amulet",
};

export function isEquipmentSlot(value: unknown): value is EquipmentSlot {
  return (EQUIPMENT_SLOTS as readonly unknown[]).includes(value);
}

/** Where this item is worn, or null when it cannot be. */
export function equipmentSlotOf(item: ItemType): EquipmentSlot | null {
  return WEARABLE[item] ?? armourMade(item)?.slot ?? null;
}

/** Does this player wear the item? Only then it does something. */
export function wears(item: ItemType, equipment: Equipment | undefined): boolean {
  const slot = equipmentSlotOf(item);
  return slot !== null && equipment?.[slot] === item;
}

/** Puts on the item in an inventory slot; what was worn there comes into that inventory slot. False when it cannot be worn. */
export function equip(inventory: Inventory, equipment: Equipment, inventorySlot: number): boolean {
  const item = inventory[inventorySlot];
  const slot = item ? equipmentSlotOf(item) : null;
  if (!item || !slot) return false;
  inventory[inventorySlot] = equipment[slot] ?? null;
  equipment[slot] = item;
  return true;
}

/** Takes a worn item off, into the first free inventory slot. Returns why not, or null. */
export function unequip(inventory: Inventory, equipment: Equipment, slot: EquipmentSlot): string | null {
  const item = equipment[slot];
  if (!item) return null;
  const free = inventory.indexOf(null);
  if (free < 0) return "Your inventory is full.";
  inventory[free] = item;
  delete equipment[slot];
  return null;
}

/** Reads saved equipment defensively: only items in the slot where they are worn. */
export function parseEquipment(value: unknown): Equipment {
  const raw = (typeof value === "object" && value !== null ? value : {}) as Record<string, unknown>;
  const equipment: Equipment = {};
  for (const slot of EQUIPMENT_SLOTS) {
    const item = raw[slot];
    if (isItemType(item) && equipmentSlotOf(item) === slot) equipment[slot] = item;
  }
  return equipment;
}
