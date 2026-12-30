import type { CrewJobId } from "@prymoris/shared";
import type { QuestWorld } from "../quests";
import { Backburn } from "./backburn";
import type { CrewJob } from "./crewJob";
import { LanternKeepers } from "./lanterns";
import { LongNet } from "./longNet";
import { Tusker } from "./tusker";
import { TwoHammers } from "./twoHammers";
import { TwoWaves } from "./twoWaves";
import { Whip } from "./whip";

/** The crew job of this kind, with these players. */
export function createCrewJob(kind: CrewJobId, world: QuestWorld, ids: string[]): CrewJob {
  switch (kind) {
    case "net":
      return new LongNet(world, ids);
    case "tusker":
      return new Tusker(world, ids);
    case "waves":
      return new TwoWaves(world, ids);
    case "hammers":
      return new TwoHammers(world, ids);
    case "backburn":
      return new Backburn(world, ids);
    case "whip":
      return new Whip(world, ids);
    case "lanterns":
      return new LanternKeepers(world, ids);
  }
}
