import type { Backburn } from "../backburn";
import type { CrewJob } from "../crewJob";
import type { LanternKeepers } from "../lanterns";
import type { LongNet } from "../longNet";
import type { Tusker } from "../tusker";
import type { TwoHammers } from "../twoHammers";
import type { TwoWaves } from "../twoWaves";
import type { Whip } from "../whip";
import { backburnBot } from "./backburn";
import type { Bot } from "./bot";
import { hammersBot } from "./hammers";
import { lanternsBot } from "./lanterns";
import { netBot } from "./net";
import { tuskerBot } from "./tusker";
import { wavesBot } from "./waves";
import { whipBot } from "./whip";

export { Helper, type Bot } from "./bot";

/** Good: it knows what to do, with the small mistakes of a person. Lazy: the easiest way to get anything. */
export type Skill = "good" | "lazy";

/** A bot for this player of the job. It makes its own small mistakes, with these random numbers. */
export function createBot(job: CrewJob, id: string, skill: Skill = "good", random: () => number = Math.random): Bot {
  switch (job.kind) {
    case "net":
      return netBot(job as unknown as LongNet, id, skill);
    case "tusker":
      return tuskerBot(job as unknown as Tusker, id, skill, random);
    case "waves":
      return wavesBot(job as unknown as TwoWaves, id, skill, random);
    case "hammers":
      return hammersBot(job as unknown as TwoHammers, id, skill, random);
    case "backburn":
      return backburnBot(job as unknown as Backburn, skill);
    case "whip":
      return whipBot(job as unknown as Whip, id, skill);
    case "lanterns":
      return lanternsBot(job as unknown as LanternKeepers, skill, random);
  }
}
