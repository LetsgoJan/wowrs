import { addItem, emptyInventory, ownsItem, type Inventory } from "@wowrs/shared";
import type { Ball } from "./ball";
import type { Quest, QuestAction, QuestWorld } from "./quests";

/**
 * The Giant's Ring (see Giant's Reach in docs/DESIGN.md): the Baby Giant in the Rimefrost keeps it. Every player who
 * fought a Baby Giant when it is defeated and has no ring yet gets one; the Giant spares whoever wears it.
 */
export class GiantsRing implements Quest {
  constructor(private world: QuestWorld) {}

  spawnNpcs(): void {}

  actions(): QuestAction[] {
    return [];
  }

  defeated(npc: Ball, players: readonly Ball[]): void {
    if (npc.name !== "Baby Giant") return;
    for (const player of players) {
      const inventory: Inventory = (player.inventory ??= emptyInventory());
      if (ownsItem("giantsRing", player)) continue;
      if (!addItem(inventory, "giantsRing")) {
        this.world.tell(player.id, { type: "notice", text: "The Baby Giant dropped a big ring, but your inventory is full." });
        continue;
      }
      this.world.tell(player.id, { type: "questNews", text: "You found the Giant's Ring! Wear it, and the Giant in Giant's Reach will know it." });
    }
  }

  tick(): void {}
}
