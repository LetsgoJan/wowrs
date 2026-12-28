import { fuse } from "./fusion";
import type { Inventory } from "./inventory";
import { tileCenter } from "./map";

/** The forge in the smithy (see Forge in docs/DESIGN.md): at the anvil, pieces of armour are fused into one. The server decides. */

/** The middle of the anvil, on the map of the inside of the smithy (see SMITHY_PLAN). Without a radius, so that the furnace close to it goes first where both are near. */
export const FORGE_PLACE = { x: tileCenter(7), y: tileCenter(5), radius: 0 };
export const FORGE_HINT = "Press {action} to fuse armour";
/** The forge window works within this distance of the middle of the anvil. */
export const FORGE_RANGE = 60;

/**
 * Fuses the items in these slots into `item`, which comes in the first of them. Nothing changes when that is not what
 * they give: the player then saw something else than what is in its inventory now. Returns whether it was done.
 */
export function fuseSlots(inventory: Inventory, slots: readonly number[], item: string): boolean {
  if (new Set(slots).size !== slots.length) return false;
  const items = slots.flatMap((slot) => inventory[slot] ?? []);
  if (items.length !== slots.length) return false;
  const result = fuse(items);
  if (!("item" in result) || result.item !== item) return false;
  for (const slot of slots) inventory[slot] = null;
  inventory[Math.min(...slots)] = result.item;
  return true;
}
