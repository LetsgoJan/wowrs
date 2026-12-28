import type { SoloChoice } from "../ball";
import type { QuestWorld } from "../quests";
import type { SoloFight } from "./soloFight";
import { TideHermit } from "./tideHermit";
import { WrongSkeleton } from "./wrongSkeleton";

/** The fight with the solo boss a player goes to. */
export function createSoloFight(world: QuestWorld, playerId: string, choice: SoloChoice): SoloFight {
  switch (choice.boss) {
    case "hermit":
      return new TideHermit(world, playerId, "hermit");
    case "bones":
      return new WrongSkeleton(world, playerId, choice);
    default:
      throw new Error(`not built yet: ${choice.boss}`);
  }
}
