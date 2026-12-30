import { CREW_JOBS, CREW_PLACES, crewHint } from "@prymoris/shared";
import type { Ball } from "../ball";
import type { Quest, QuestAction, QuestWorld } from "../quests";

/** The things in the world where the crew jobs begin (see Crew jobs in docs/DESIGN.md). */
export class CrewPlaces implements Quest {
  constructor(private world: QuestWorld) {}

  spawnNpcs(): void {}
  defeated(): void {}
  tick(): void {}

  actions(player: Ball): QuestAction[] {
    const crews = this.world.crews();
    if (!crews || player.crossing) return [];
    return CREW_JOBS.map((job) => {
      const waiting = crews.waitingFor(job);
      return { place: CREW_PLACES[job], hint: crewHint(job, waiting.length, waiting.includes(player.id)), act: () => crews.join(player.id, job, false, true) };
    });
  }
}
