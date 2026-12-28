import type { SoloChoice } from "../ball";
import type { QuestWorld } from "../quests";
import type { SoloFight } from "./soloFight";
import { TideHermit } from "./tideHermit";

/** The fight with the solo boss a player goes to. */
export function createSoloFight(world: QuestWorld, playerId: string, choice: SoloChoice): SoloFight {
  switch (choice.boss) {
    case "hermit":
      return new TideHermit(world, playerId, "hermit");
    default:
      throw new Error(`not built yet: ${choice.boss}`);
  }
}
