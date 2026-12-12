import { mapWorkObjects, type GameMap, type WorkState } from "@wowrs/shared";
import type { Ball } from "./ball";
import { cookingFactory } from "./cooking";
import { FishingWaters } from "./fishing";
import { Jobs, type WorkSpot } from "./jobs";
import type { Random } from "./world";

/**
 * The jobs of one map (see Jobs in docs/DESIGN.md): where their work spots are, their minigames,
 * and what changes in the world because of them (bubble spots, ...). A job without a factory
 * cannot be started yet.
 */
export class JobSystems {
  readonly jobs: Jobs;
  private fishing: FishingWaters;
  /** The work spots of the work objects on the map (choppable trees, ore rocks, ...). */
  private fixedSpots: WorkSpot[];

  constructor(map: GameMap, random: Random) {
    this.fishing = new FishingWaters(map, random);
    this.fixedSpots = mapWorkObjects(map).map(({ job, x, y, radius }) => ({ job, x, y, radius }));
    this.jobs = new Jobs(() => [...this.fixedSpots, ...this.fishing.spots()], {
      fishing: this.fishing.factory,
      cooking: cookingFactory(random),
    });
  }

  /** Advances the world of the jobs and every job being done. */
  tick(players: ReadonlyMap<string, Ball>, dtMs: number): void {
    this.fishing.tick(dtMs);
    this.jobs.tick(players, dtMs);
  }

  /** What everybody on the map sees of the jobs. */
  state(): WorkState {
    return { bubbles: this.fishing.state() };
  }
}
