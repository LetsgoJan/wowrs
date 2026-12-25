import { isTradable, type ItemType, type TradeView } from "@prymoris/shared";

/** The texts of the trade window (see Trading in docs/DESIGN.md), apart from the page so they can be tested. */

/** Can the player click Accept now? */
export function canAccept({ mine, theirs, locked }: TradeView): boolean {
  const empty = mine.slots.length === 0 && mine.coins === 0 && theirs.items.length === 0 && theirs.coins === 0;
  return !locked && !empty && !mine.accepted;
}

/** What the line below the offers says. */
export function tradeStatus({ partner, mine, theirs }: TradeView): string {
  if (mine.accepted) return `Waiting for ${partner} to accept.`;
  if (theirs.accepted) return `${partner} accepted. Check both offers.`;
  return "Click items in your inventory to offer them. Every change takes back both accepts.";
}

/** What was typed as an offer of coins: a whole number, at most what the player has; empty is 0. Null: not a number. */
export function readCoins(text: string, have: number): number | null {
  const digits = text.replace(/[\s,.]/g, "");
  return /^\d*$/.test(digits) ? Math.min(Number(digits), have) : null;
}

/** What a click on an item in the inventory does while trading, for its tooltip. */
export function offerHint(item: ItemType, offered: boolean): string {
  if (offered) return "Click to take it back";
  return isTradable(item) ? "Click to offer it" : "You cannot trade it";
}
