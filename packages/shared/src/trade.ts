import { addItem, freeSlots, type Inventory, type ItemType } from "./inventory";

/** Trading between two players (see Trading in docs/DESIGN.md). The server decides everything. */

/** A player can ask another one to trade within this distance (center to center). */
export const TRADE_RANGE = 100;
/** A trade stops when the players are further apart than this. */
export const TRADE_MAX_DISTANCE = 150;
/** How long a request can be accepted (ms). */
export const TRADE_REQUEST_MS = 30_000;
/** A player can send one request in this time (ms). */
export const TRADE_REQUEST_INTERVAL_MS = 5000;
/** After a change of an offer nobody can accept for this long (ms), so nobody accepts what it did not see. */
export const TRADE_LOCK_MS = 2000;

export const TRADE_NOTICES = {
  nobody: "There is nobody close enough to trade with.",
  notHere: "You cannot trade here.",
  tooFast: "You are asking to trade too fast.",
  untradable: "You cannot trade that item.",
  stopped: "The trade stopped.",
} as const;

/**
 * Items that stay with their player: those of a quest, those a player gets again for free when it has none (they could
 * be copied without end), and the teleport scroll (it is bought only once: without it teleporting stays locked).
 */
const UNTRADABLE: readonly ItemType[] = ["gullLetter", "salvage", "driftmoorShell", "giantsRing", "teleportScroll"];

export function isTradable(item: ItemType): boolean {
  return !UNTRADABLE.includes(item);
}

/** What a player offers: the slots of its inventory, in the order it offered them, and coins. */
export interface TradeOffer {
  slots: number[];
  coins: number;
}

/** What a player sees of its trade. */
export interface TradeView {
  /** The name of the other player. */
  partner: string;
  mine: TradeOffer & { accepted: boolean };
  theirs: { items: ItemType[]; coins: number; accepted: boolean };
  /** An offer just changed: nobody can accept yet. */
  locked: boolean;
}

/** One side of a swap: what the player has, and what it offers of that. */
export interface TradeSide {
  inventory: Inventory;
  coins: number;
  offer: TradeOffer;
}

export const itemsOf = ({ inventory, offer }: Pick<TradeSide, "inventory" | "offer">): ItemType[] => offer.slots.flatMap((slot) => inventory[slot] ?? []);

/** Is there room in the inventory of `side` for what it gets from `other`, once its own offer is gone? */
export function hasRoomFor(side: TradeSide, other: TradeSide): boolean {
  return freeSlots(side.inventory) + side.offer.slots.length >= other.offer.slots.length;
}

/**
 * Swaps both offers: all of it, or nothing. It changes both inventories and returns the coins of both after it; null (and
 * nothing changes) when somebody does not have what it offers, offers what cannot be traded, or has no room.
 */
export function swapOffers(a: TradeSide, b: TradeSide): [number, number] | null {
  if (!canGive(a) || !canGive(b) || !hasRoomFor(a, b) || !hasRoomFor(b, a)) return null;
  const [fromA, fromB] = [itemsOf(a), itemsOf(b)];
  for (const { inventory, offer } of [a, b]) for (const slot of offer.slots) inventory[slot] = null;
  for (const item of fromB) addItem(a.inventory, item);
  for (const item of fromA) addItem(b.inventory, item);
  return [a.coins - a.offer.coins + b.offer.coins, b.coins - b.offer.coins + a.offer.coins];
}

function canGive({ inventory, coins, offer }: TradeSide): boolean {
  const items = offer.slots.map((slot) => inventory[slot]);
  return (
    new Set(offer.slots).size === offer.slots.length &&
    items.every((item) => item && isTradable(item)) &&
    Number.isSafeInteger(offer.coins) &&
    offer.coins >= 0 &&
    offer.coins <= coins
  );
}
