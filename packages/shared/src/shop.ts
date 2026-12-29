import { BOSS_ITEM_EFFECTS, isBossItem } from "./bossItems";
import { armourMade, pointsOf, pointsText } from "./fusion";
import { equipmentSlotOf, type Equipment } from "./equipment";
import type { Element } from "./elements";
import type { Bank } from "./bank";
import { ownsItem, type Inventory, type ItemType, type PlainItem } from "./inventory";

/** The Wizard's shop (see Elemental spells in docs/DESIGN.md). */

/** A health potion heals this percentage of the max health. */
export const POTION_HEAL_PERCENT = 20;
/** After drinking a potion, the next one can be drunk this much later (ms). */
export const POTION_COOLDOWN_MS = 3000;

export interface ShopArticle {
  item: PlainItem;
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
    description: "Use it to unlock teleporting for good: press {teleport} near a Wizard to go to the other map.",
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
  bank?: Bank | null;
  equipment?: Equipment;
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

const USABLE_ITEMS: readonly ItemType[] = ["healthPotion", "teleportScroll", "driftmoorShell"];

/** Does clicking this item in the inventory do something: use it, or put it on? */
export function isUsable(item: ItemType): boolean {
  return USABLE_ITEMS.includes(item) || equipmentSlotOf(item) !== null;
}

/** What hovering over an item in the inventory says: "Click to drink", or null when it cannot be used. */
export function useHint(item: ItemType): string | null {
  if (!isUsable(item)) return null;
  if (equipmentSlotOf(item)) return "Click to wear";
  if (item === "driftmoorShell") return "Click to go to the pier of the fishing village";
  return item === "healthPotion" ? "Click to drink" : "Click to use";
}

/** Who wears a talisman deals this much more damage with its element. */
export const TALISMAN_PERCENT = 10;
/** The talismans, one for every element: a reward of bounties (see BOUNTY_RULES). */
export const TALISMAN_ITEMS = ["waterTalisman", "fireTalisman", "natureTalisman", "iceTalisman", "airTalisman", "earthTalisman", "lavaTalisman"] as const satisfies readonly PlainItem[];
/** The talismans and their element. */
export const TALISMANS: Partial<Record<ItemType, Element>> = { waterTalisman: "water", fireTalisman: "fire", natureTalisman: "nature", iceTalisman: "ice", airTalisman: "air", earthTalisman: "earth", lavaTalisman: "lava" };

/** What an item does while it is worn, for its tooltip, or null. */
export function wornEffect(item: ItemType): string | null {
  const element = TALISMANS[item];
  if (element) return `${TALISMAN_PERCENT}% more ${element} damage while you wear it`;
  if (isBossItem(item)) return `${BOSS_ITEM_EFFECTS[item]}, while you wear it`;
  const armour = armourMade(item);
  if (armour) return `${pointsText(pointsOf(armour.made))} while you wear it`;
  return item === "giantsRing" ? "the Giant leaves you alone while you wear it" : null;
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
