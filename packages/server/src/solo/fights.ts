import type { SoloChoice } from "../ball";
import type { QuestWorld } from "../quests";
import type { SoloFight } from "./soloFight";
import { LivingWire } from "./livingWire";
import { StoppedHour } from "./stoppedHour";
import { TideHermit } from "./tideHermit";
import { WrongSkeleton } from "./wrongSkeleton";

/** The fight with the solo boss a player goes to. */
export function createSoloFight(world: QuestWorld, playerId: string, choice: SoloChoice): SoloFight {
  switch (choice.boss) {
    case "hermit":
      return new TideHermit(world, playerId, "hermit");
    case "bones":
      return new WrongSkeleton(world, playerId, choice);
    case "wire":
      return new LivingWire(world, playerId, "wire");
    case "hour":
      return new StoppedHour(world, playerId, "hour");
  }
}
