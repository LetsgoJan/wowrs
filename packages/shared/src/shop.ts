import { ownsItem, type Inventory, type ItemType } from "./inventory";

/** The Wizard's shop (see Elemental spells in docs/DESIGN.md). */

/** A health potion heals this percentage of the max health. */
export const POTION_HEAL_PERCENT = 20;
/** After drinking a potion, the next one can be drunk this much later (ms). */
export const POTION_COOLDOWN_MS = 3000;

export interface ShopArticle {
  item: ItemType;
  /** Price in coins. */
  price: number;
  /** What it does, shown when hovering over it in the shop. */
  description: string;
}

export const SHOP_ARTICLES: readonly ShopArticle[] = [
  {
    item: "healthPotion",
    price: 100,
    description: `Drink it to heal ${POTION_HEAL_PERCENT}% of your max health. You can drink one every ${POTION_COOLDOWN_MS / 1000} seconds.`,
  },
  {
    item: "teleportScroll",
    price: 1000,
    description: "Use it to unlock teleporting for good: press T near a Wizard to go to the other map.",
  },
  {
    item: "driftmoorShell",
    price: 500,
    description: "Blow on it to go to the pier of the fishing village, where you can summon the Warden. Only for who finished Forty Paces and lost the shell.",
  },
];

export function shopArticle(item: ItemType): ShopArticle | undefined {
  return SHOP_ARTICLES.find((a) => a.item === item);
}

/** What of a player decides which articles it can buy. */
export interface ShopCustomer {
  inventory?: Inventory;
  bank?: (ItemType | null)[] | null;
  teleportUnlocked?: boolean;
  scrollBought?: boolean;
  /** It finished the quest Forty Paces. */
  questDone: boolean;
}

/** Why a player cannot buy an article at all, whatever its coins: what its row shows and what it is told. Null: it can. */
export function notForSale(item: ItemType, customer: ShopCustomer): { label: string; notice: string } | null {
  if (item === "teleportScroll" && (customer.scrollBought || customer.teleportUnlocked)) return { label: "Sold", notice: SHOP_NOTICES.scrollOnce };
  if (item === "driftmoorShell") {
    if (ownsItem(item, customer)) return { label: "Owned", notice: SHOP_NOTICES.shellOwned };
    if (!customer.questDone) return { label: "Locked", notice: SHOP_NOTICES.shellLocked };
  }
  return null;
}

/** Items that are used by clicking them in the inventory. */
export const USABLE_ITEMS: readonly ItemType[] = ["healthPotion", "teleportScroll", "driftmoorShell"];

/** What hovering over an item in the inventory says: "Click to drink", or null when it cannot be used. */
export function useHint(item: ItemType): string | null {
  if (!USABLE_ITEMS.includes(item)) return null;
  if (item === "driftmoorShell") return "Click to go to the pier of the fishing village";
  return item === "healthPotion" ? "Click to drink" : "Click to use";
}

/** Who carries a Water Talisman deals this much more damage with water (more talismans do not add up). */
export const WATER_TALISMAN_PERCENT = 10;

/** What an item does just by being in the inventory, for its tooltip, or null. */
export function carryEffect(item: ItemType): string | null {
  return item === "waterTalisman" ? `${WATER_TALISMAN_PERCENT}% more water damage while you carry it` : null;
}

export const SHOP_NOTICES = {
  notEnoughCoins: "Not enough coins.",
  inventoryFull: "Your inventory is full.",
  scrollOnce: "You can only buy the teleport scroll once.",
  shellOwned: "You already have a Driftmoor Shell.",
  shellLocked: "Only who finished Forty Paces can buy a Driftmoor Shell.",
  fullHealth: "You are already at full health.",
  potionCooldown: "You can drink another potion in a moment.",
  teleportLocked: "Buy a teleport scroll from the Wizard first.",
  scrollUnused: "Click the teleport scroll in your inventory first.",
} as const;
