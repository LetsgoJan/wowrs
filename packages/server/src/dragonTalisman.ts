import { TALISMAN_DROPS } from "@prymoris/shared";
import type { Ball } from "./ball";
import type { Quest, QuestAction, QuestWorld } from "./quests";
import { leaveTalisman } from "./talismans";

/**
 * The Fire Talisman (see Inventory and coins in docs/DESIGN.md): when the Dragon is defeated, it leaves one with a
 * chance of TALISMAN_DROPS, for one of the players who fought it, chosen at random.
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
      chance: TALISMAN_DROPS.fireTalisman.chance,
      found: "Something glows in the ashes of the Dragon.",
      lost: "it crumbles to ash",
    });
  }

  tick(): void {}
}
