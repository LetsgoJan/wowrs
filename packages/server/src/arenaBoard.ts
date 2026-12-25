import { ARENA_BOARD_HINT, ARENA_BOARD_PLACE } from "@prymoris/shared";
import type { Ball } from "./ball";
import type { Quest, QuestAction, QuestWorld } from "./quests";

/** The board with the arena settings in the barracks (see Arena in docs/DESIGN.md): E opens its window. */
export class ArenaBoard implements Quest {
  constructor(private world: QuestWorld) {}

  spawnNpcs(): void {}

  actions(player: Ball): QuestAction[] {
    return [{ place: ARENA_BOARD_PLACE, hint: ARENA_BOARD_HINT, act: () => this.world.tell(player.id, { type: "arenaBoard" }) }];
  }

  defeated(): void {}

  tick(): void {}
}
