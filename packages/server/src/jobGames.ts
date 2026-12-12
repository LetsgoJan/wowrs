import { mapWorkObjects, type GameMap, type MoveInput, type WorkState } from "@wowrs/shared";
import type { Ball } from "./ball";
import { brewingFactory } from "./brewing";
import { cookingFactory } from "./cooking";
import { FishingWaters } from "./fishing";
import { Jobs, type WorkSpot } from "./jobs";
import { iceSawingFactory } from "./iceSawing";
import { Quarry } from "./mining";
import { smeltingFactory } from "./smelting";
import type { Random } from "./world";
import { Forest } from "./woodcutting";

/**
 * The jobs of one map (see Jobs in docs/DESIGN.md): where their work spots are, their minigames,
 * and what changes in the world because of them (bubble spots, ...). A job without a factory
 * cannot be started yet.
 */
export class JobSystems {
  readonly jobs: Jobs;
  private fishing: FishingWaters;
  private forest = new Forest();
  private quarry: Quarry;
  /** The work spots of the work objects on the map (choppable trees, ore rocks, ...). */
  private fixedSpots: WorkSpot[];

  constructor(map: GameMap, random: Random) {
    this.fishing = new FishingWaters(map, random);
    this.fixedSpots = mapWorkObjects(map).map(({ job, x, y, radius }) => ({ job, x, y, radius }));
    this.quarry = new Quarry(
      this.fixedSpots.filter((s) => s.job === "mining"),
      random,
    );
    this.jobs = new Jobs(() => [...this.fixedSpots, ...this.fishing.spots()], {
      fishing: this.fishing.factory,
      cooking: cookingFactory(random),
      woodcutting: this.forest.factory,
      mining: this.quarry.factory,
      smelting: smeltingFactory,
      iceSawing: iceSawingFactory(map, random),
      brewing: brewingFactory(map, random),
    });
  }

  /** Advances the world of the jobs and every job being done. */
  tick(players: ReadonlyMap<string, Ball>, dtMs: number): void {
    this.fishing.tick(dtMs);
    this.forest.tick(dtMs);
    this.quarry.tick(dtMs);
    this.jobs.tick(players, dtMs);
  }

  /** After a movement step of a player: running into an ore rock is a bump for mining. */
  moved(player: Ball, input: MoveInput): void {
    this.quarry.moved(player, input, this.jobs);
  }

  /** Forgets a player that left the map. */
  forget(id: string): void {
    this.quarry.forget(id);
  }

  /** What everybody on the map sees of the jobs. */
  state(): WorkState {
    return { bubbles: this.fishing.state(), stumps: this.forest.state(), rocks: this.quarry.state() };
  }
}
