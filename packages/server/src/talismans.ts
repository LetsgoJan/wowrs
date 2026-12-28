import { ITEMS, addItem, addToBank, emptyInventory, type PlainItem } from "@prymoris/shared";
import type { Ball } from "./ball";
import type { QuestWorld } from "./quests";

/**
 * A boss that was defeated leaves a talisman with this chance (see Inventory and coins in docs/DESIGN.md): one, for one
 * of the players who fought it, chosen at random. It goes into the inventory, or into the bank when that is full.
 */
export function leaveTalisman(
  world: QuestWorld,
  players: readonly Ball[],
  { boss, item, chance, found, lost }: { boss: string; item: PlainItem; chance: number; /** Where it was found: "Something glows in the ashes of the Dragon." */ found: string; /** What happens to it without room: "it crumbles to ash". */ lost: string },
): void {
  if (players.length === 0 || world.random() >= chance) return;
  const { name } = ITEMS[item];
  const winner = players[Math.min(players.length - 1, Math.floor(world.random() * players.length))];
  for (const player of players) {
    if (player !== winner) world.tell(player.id, { type: "notice", text: `The ${boss} left a ${name}, and ${winner.name} got it.` });
  }
  const tell = (text: string) => world.tell(winner.id, { type: "questNews", text });
  if (addItem((winner.inventory ??= emptyInventory()), item)) tell(`${found} You found a ${name}!`);
  else if (winner.bank && addToBank(winner.bank, item)) tell(`You found a ${name}! Your inventory is full: it is in your bank.`);
  else tell(`The ${boss} left a ${name} for you, but you have no room for it, and ${lost}.`);
}
