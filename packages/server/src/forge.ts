import { FORGE_HINT, FORGE_PLACE } from "@prymoris/shared";
import type { Ball } from "./ball";
import type { Quest, QuestAction, QuestWorld } from "./quests";

/** The anvil in the smithy (see Forge in docs/DESIGN.md): E opens the forge window. */
export class Forge implements Quest {
  constructor(private world: QuestWorld) {}

  spawnNpcs(): void {}

  actions(player: Ball): QuestAction[] {
    return [{ place: FORGE_PLACE, hint: FORGE_HINT, act: () => this.world.tell(player.id, { type: "forge" }) }];
  }

  defeated(): void {}

  tick(): void {}
}
