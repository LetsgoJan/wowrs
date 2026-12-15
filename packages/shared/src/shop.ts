import type { ItemType } from "./inventory";

/** The Wizard's shop (see Elemental spells in docs/DESIGN.md). */

/** A health potion heals this percentage of the max health. */
export const POTION_HEAL_PERCENT = 20;
/** After drinking a potion, the next one can be drunk this much later (ms). */
export const POTION_COOLDOWN_MS = 3000;

export interface ShopArticle {
  item: ItemType;
  /** Price in coins. */
  price: number;
  /** Can be bought only once per character. */
  once: boolean;
  /** What it does, shown when hovering over it in the shop. */
  description: string;
}

export const SHOP_ARTICLES: readonly ShopArticle[] = [
  {
    item: "healthPotion",
    price: 100,
    once: false,
    description: `Drink it to heal ${POTION_HEAL_PERCENT}% of your max health. You can drink one every ${POTION_COOLDOWN_MS / 1000} seconds.`,
  },
  {
    item: "teleportScroll",
    price: 1000,
    once: true,
    description: "Use it to unlock teleporting for good: press T near a Wizard to go to the other map.",
  },
];

export function shopArticle(item: ItemType): ShopArticle | undefined {
  return SHOP_ARTICLES.find((a) => a.item === item);
}

/** Items that are used by clicking them in the inventory. */
export const USABLE_ITEMS: readonly ItemType[] = ["healthPotion", "teleportScroll", "driftmoorShell"];

/** What hovering over an item in the inventory says: "Click to drink", or null when it cannot be used. */
export function useHint(item: ItemType): string | null {
  if (!USABLE_ITEMS.includes(item)) return null;
  if (item === "driftmoorShell") return "Click to go to the bell on the cape";
  return item === "healthPotion" ? "Click to drink" : "Click to use";
}

/** Items that cannot be dropped: the teleport scroll and the items of the quests. */
export const UNDROPPABLE_ITEMS: readonly ItemType[] = ["teleportScroll", "bellPiece", "drownedBell", "bellClapper", "driftmoorShell", "giantsRing"];

export const SHOP_NOTICES = {
  notEnoughCoins: "Not enough coins.",
  inventoryFull: "Your inventory is full.",
  scrollOnce: "You can only buy the teleport scroll once.",
  fullHealth: "You are already at full health.",
  potionCooldown: "You can drink another potion in a moment.",
  teleportLocked: "Buy a teleport scroll from the Wizard first.",
  scrollUnused: "Click the teleport scroll in your inventory first.",
} as const;
