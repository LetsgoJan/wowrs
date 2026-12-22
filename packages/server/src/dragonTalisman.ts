import type { Ball } from "./ball";
import type { Quest, QuestAction, QuestWorld } from "./quests";
import { leaveTalisman } from "./talismans";

/** The chance that the Dragon leaves a Fire Talisman, every time it is defeated. */
export const FIRE_TALISMAN_CHANCE = 1 / 200;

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
    if (npc.name !== "Dragon") return;
    leaveTalisman(this.world, players, {
      boss: "Dragon",
      item: "fireTalisman",
      chance: FIRE_TALISMAN_CHANCE,
      found: "Something glows in the ashes of the Dragon.",
      lost: "it crumbles to ash",
    });
  }

  tick(): void {}
}
