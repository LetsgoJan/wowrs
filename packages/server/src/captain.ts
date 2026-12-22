import { CAPTAIN, CAPTAIN_PLACE } from "@wowrs/shared";
import { say, type Dialog, type Quest, type QuestAction, type QuestWorld } from "./quests";

/** The Captain of the barracks (see Barracks in docs/DESIGN.md). Not a quest, but someone to talk to like the Banker. */
export class Captain implements Quest {
  constructor(private world: QuestWorld) {}

  spawnNpcs(): void {
    this.world.spawnFriendly(CAPTAIN, CAPTAIN_PLACE.x, CAPTAIN_PLACE.y);
  }

  actions(): QuestAction[] {
    return [{ place: CAPTAIN_PLACE, hint: "Press E to talk", act: () => this.talk() }];
  }

  defeated(): void {}

  tick(): void {}

  private talk(): Dialog {
    return say(CAPTAIN, "Welcome to the barracks. We keep the monsters out of Driftmoor.");
  }
}
