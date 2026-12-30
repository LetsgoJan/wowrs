import { CREW_INFO, CREW_MAPS, TICK_MS, allStyles, emptyInventory, perElement, xpForLevel, type CrewJobId } from "@prymoris/shared";
import { seeded } from "../solo/testSolo";
import type { SavedProgress } from "../progress";
import { World } from "../world";
import { Helper, createBot, type Skill } from "./bots";
import type { CrewJob } from "./crewJob";
import { createCrewJob } from "./createCrewJob";

/** Shared setup for the tests of the crew jobs. */

/** A field with these players, level 10, and the job that begins on it. */
export function crewField(kind: CrewJobId, ids: string[], seed = 1): { world: World; job: CrewJob; random: () => number } {
  let job!: CrewJob;
  const random = seeded(seed);
  const world = new World(random, CREW_MAPS[kind], "town", (questWorld) => [(job = createCrewJob(kind, questWorld, ids))]);
  for (const id of ids) world.addPlayer(id, id, { progress: crewProgress(kind) });
  job.rulesMs = 0;
  job.prepare();
  return { world, job, random };
}

/** The progress of a player that can do this job. */
export function crewProgress(kind: CrewJobId): SavedProgress {
  const { element } = CREW_INFO[kind];
  return { styleXp: allStyles(perElement(xpForLevel(10))), unlockedSpells: [element], element, mapId: "town", position: null, health: null, coins: 0, inventory: emptyInventory(), teleportUnlocked: false, scrollBought: false };
}

/** Lets bots do a job for some minutes: the XP per hour of each of them, and how it went. */
export function playCrew(kind: CrewJobId, skill: Skill, minutes: number, seed = 1, players = 2, watch?: (job: CrewJob, ms: number, world: World) => void) {
  const ids = Array.from({ length: players }, (_, i) => `p${i}`);
  const { world, job, random } = crewField(kind, ids, seed);
  const helpers = ids.map((id) => new Helper(id, world, job, createBot(job, id, skill, random)));
  for (let ms = 0; ms < minutes * 60_000; ms += TICK_MS) {
    for (const helper of helpers) helper.act();
    world.tick(TICK_MS);
    watch?.(job, ms, world);
  }
  const { tempoMs, durationMs, topTempo, good, bad } = job.stats;
  return { xpPerHour: Math.round((job.xp * 60) / minutes), tempo: tempoMs / durationMs, topTempo, good, bad };
}
