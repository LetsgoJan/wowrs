import { COINS_EARNED, count as addCount, tutorialHandedIn } from "@prymoris/shared";
import {
  INVENTORY_FULL,
  JOB_ITEMS,
  addItem,
  itemValue,
  nothingToHandIn,
  removeAllOf,
  type Station,
} from "@prymoris/shared";
import type { Ball } from "./ball";
import { inventoryOf, type JobEvent } from "./jobs";

/**
 * E at a supply or deposit object (see Jobs in docs/DESIGN.md). A supply object gives one of its
 * job's raw item; a deposit object takes all items of its job and pays their coins.
 * Returns what to tell the player, or null.
 */
export function useStation(player: Ball, station: Station): JobEvent | null {
  const inventory = inventoryOf(player);
  const { item, raw } = JOB_ITEMS[station.job];
  if (station.kind === "supply") {
    if (!raw) return null;
    return addItem(inventory, raw) ? null : { type: "notice", text: INVENTORY_FULL };
  }
  const count = removeAllOf(inventory, item);
  if (count === 0) return { type: "notice", text: nothingToHandIn(station.job) };
  const coins = count * itemValue(item);
  player.coins = (player.coins ?? 0) + coins;
  addCount((player.counts ??= {}), COINS_EARNED, coins);
  tutorialHandedIn((player.tutorial ??= {}), station.job, count);
  return { type: "coins", coins };
}
