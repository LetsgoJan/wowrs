import type { ItemType } from "./inventory";

/** The Wizard's shop (see Elemental spells in docs/DESIGN.md). */

export interface ShopArticle {
  item: ItemType;
  /** Price in coins. */
  price: number;
  /** Can be bought only once per character. */
  once: boolean;
}

export const SHOP_ARTICLES: readonly ShopArticle[] = [
  { item: "healthPotion", price: 100, once: false },
  { item: "teleportScroll", price: 1000, once: true },
];

export function shopArticle(item: ItemType): ShopArticle | undefined {
  return SHOP_ARTICLES.find((a) => a.item === item);
}

/** A health potion heals this percentage of the max health. */
export const POTION_HEAL_PERCENT = 20;
/** After drinking a potion, the next one can be drunk this much later (ms). */
export const POTION_COOLDOWN_MS = 3000;

/** Items that are used by clicking them in the inventory. */
export const USABLE_ITEMS: readonly ItemType[] = ["healthPotion", "teleportScroll"];
/** Items that cannot be dropped. */
export const UNDROPPABLE_ITEMS: readonly ItemType[] = ["teleportScroll"];

export const SHOP_NOTICES = {
  notEnoughCoins: "Not enough coins.",
  inventoryFull: "Your inventory is full.",
  scrollOnce: "You can only buy the teleport scroll once.",
  fullHealth: "You are already at full health.",
  potionCooldown: "You can drink another potion in a moment.",
  teleportLocked: "Use a teleport scroll to unlock teleporting.",
} as const;
