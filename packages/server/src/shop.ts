import {
  POTION_COOLDOWN_MS,
  POTION_HEAL_PERCENT,
  SHOP_NOTICES,
  addItem,
  equip,
  freeSlots,
  notForSale,
  shopArticle,
  type ItemType,
} from "@prymoris/shared";
import type { Ball } from "./ball";
import { STEP } from "./fortyPacesState";

/**
 * The Wizard's shop and the items it sells (see Elemental spells in docs/DESIGN.md). Each function
 * changes the player and returns a notice to show when it could not, or null.
 */

/** A player near a Wizard buys one of an article. */
export function buy(player: Ball, item: ItemType): string | null {
  const article = shopArticle(item);
  const inventory = player.inventory;
  if (!article || !inventory) return null;
  const refused = notForSale(item, { ...player, questDone: player.quests?.fortyPaces?.step === STEP.done });
  if (refused) return refused.notice;
  if ((player.coins ?? 0) < article.price) return SHOP_NOTICES.notEnoughCoins;
  if (freeSlots(inventory) === 0) return SHOP_NOTICES.inventoryFull;
  addItem(inventory, article.item);
  player.coins = (player.coins ?? 0) - article.price;
  if (article.item === "teleportScroll") player.scrollBought = true;
  return null;
}

/** A player uses (clicks) the item in a slot: drinks a health potion, reads a teleport scroll, or puts it on. */
export function useItem(player: Ball, slot: number): string | null {
  const item = player.inventory?.[slot];
  if (!player.inventory || !item) return null;
  if (item === "healthPotion") {
    if ((player.potionCooldownMs ?? 0) > 0) return SHOP_NOTICES.potionCooldown;
    if (player.health >= player.maxHealth) return SHOP_NOTICES.fullHealth;
    player.health = Math.min(player.maxHealth, player.health + (player.maxHealth * POTION_HEAL_PERCENT) / 100);
    player.potionCooldownMs = POTION_COOLDOWN_MS;
    player.inventory[slot] = null;
  } else if (item === "teleportScroll") {
    player.teleportUnlocked = true;
    player.inventory[slot] = null;
  } else {
    equip(player.inventory, (player.equipment ??= {}), slot);
  }
  return null;
}

/** A player drops the item in a slot: it is gone. Who drops the teleport scroll without using it can buy another. */
export function dropItem(player: Ball, slot: number): void {
  const item = player.inventory?.[slot];
  if (!player.inventory || !item) return;
  player.inventory[slot] = null;
  if (item === "teleportScroll") player.scrollBought = false;
}

/** The potion cooldown runs down. */
export function coolDownPotions(players: readonly Ball[], dtMs: number): void {
  for (const p of players) if (p.potionCooldownMs) p.potionCooldownMs = Math.max(0, p.potionCooldownMs - dtMs);
}
