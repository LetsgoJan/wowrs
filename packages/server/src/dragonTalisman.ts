import { addItem, emptyInventory } from "@wowrs/shared";
import type { Ball } from "./ball";
import type { Quest, QuestAction, QuestWorld } from "./quests";

/** The chance that the Dragon leaves a Fire Talisman, every time it is defeated. */
export const FIRE_TALISMAN_CHANCE = 1 / 1000;

/**
 * The Fire Talisman (see Inventory and coins in docs/DESIGN.md): when the Dragon is defeated, it leaves one with a
 * chance of FIRE_TALISMAN_CHANCE, for one of the players who fought it, chosen at random.
 */
export class DragonTalisman implements Quest {
  constructor(private world: QuestWorld) {}

  spawnNpcs(): void {}

  actions(): QuestAction[] {
    return [];
  }

  defeated(npc: Ball, players: readonly Ball[]): void {
    if (npc.name !== "Dragon" || players.length === 0) return;
    if (this.world.random() >= FIRE_TALISMAN_CHANCE) return;
    const winner = players[Math.min(players.length - 1, Math.floor(this.world.random() * players.length))];
    for (const player of players) {
      if (player !== winner) this.world.tell(player.id, { type: "notice", text: `The Dragon left a Fire Talisman, and ${winner.name} got it.` });
    }
    const tell = (text: string) => this.world.tell(winner.id, { type: "questNews", text });
    if (addItem((winner.inventory ??= emptyInventory()), "fireTalisman")) {
      tell("Something glows in the ashes of the Dragon. You found a Fire Talisman!");
    } else if (winner.bank && addItem(winner.bank, "fireTalisman")) {
      tell("You found a Fire Talisman! Your inventory is full: it is in your bank.");
    } else {
      tell("The Dragon left a Fire Talisman for you, but you have no room for it, and it crumbles to ash.");
    }
  }

  tick(): void {}
}
