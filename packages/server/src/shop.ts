import {
  POTION_COOLDOWN_MS,
  POTION_HEAL_PERCENT,
  SHOP_NOTICES,
  UNDROPPABLE_ITEMS,
  addItem,
  freeSlots,
  shopArticle,
  type ItemType,
} from "@wowrs/shared";
import type { Ball } from "./ball";

/**
 * The Wizard's shop and the items it sells (see Elemental spells in docs/DESIGN.md). Each function
 * changes the player and returns a notice to show when it could not, or null.
 */

/** A player near a Wizard buys one of an article. */
export function buy(player: Ball, item: ItemType): string | null {
  const article = shopArticle(item);
  const inventory = player.inventory;
  if (!article || !inventory) return null;
  if (article.item === "teleportScroll" && (player.scrollBought || player.teleportUnlocked)) return SHOP_NOTICES.scrollOnce;
  if ((player.coins ?? 0) < article.price) return SHOP_NOTICES.notEnoughCoins;
  if (freeSlots(inventory) === 0) return SHOP_NOTICES.inventoryFull;
  addItem(inventory, article.item);
  player.coins = (player.coins ?? 0) - article.price;
  if (article.item === "teleportScroll") player.scrollBought = true;
  return null;
}

/** A player uses (clicks) the item in a slot: drinks a health potion or reads a teleport scroll. */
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
  }
  return null;
}

/** Can the item in this slot be dropped? (Not the teleport scroll.) */
export function canDrop(player: Ball, slot: number): boolean {
  const item = player.inventory?.[slot];
  return !!item && !UNDROPPABLE_ITEMS.includes(item);
}

/** The potion cooldown runs down. */
export function coolDownPotions(players: readonly Ball[], dtMs: number): void {
  for (const p of players) if (p.potionCooldownMs) p.potionCooldownMs = Math.max(0, p.potionCooldownMs - dtMs);
}
