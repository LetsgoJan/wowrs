import {
  WIZARD_RANGE,
  mapBoards,
  JOB_NPCS,
  JOB_START_RANGE,
  SHOP_HINT,
  TALK_HINT,
  jobHint,
  mapStations,
  mapWorkObjects,
  stationHint,
  tutorialTalked,
  type GameMap,
  type JobId,
  type MoveInput,
  type Station,
  type WorkState,
} from "@prymoris/shared";
import type { Ball } from "./ball";
import { brewingFactory } from "./brewing";
import { cookingFactory } from "./cooking";
import { FishingWaters } from "./fishing";
import { Jobs, distanceToSpot, type WorkSpot } from "./jobs";
import { iceSawingFactory } from "./iceSawing";
import { Quarry } from "./mining";
import { smeltingFactory } from "./smelting";
import { useStation } from "./stations";
import type { Random } from "./world";
import { Forest } from "./woodcutting";

/** Something E can do for a player: how near it is, the hint that tells so (null: nothing happens now), and doing it. */
export interface KeyAction {
  distance: number;
  hint: string | null;
  act: () => void;
}

/**
 * The jobs of one map (see Jobs in docs/DESIGN.md): where their work spots are, their minigames,
 * and what changes in the world because of them (bubble spots, ...). A job without a factory
 * cannot be started yet.
 */
export class JobSystems {
  readonly jobs: Jobs;
  private fishing: FishingWaters;
  private forest: Forest;
  private quarry: Quarry;
  /** The work spots of the work objects on the map (choppable trees, ore rocks, ...). */
  private fixedSpots: WorkSpot[];
  /** The supply and deposit objects on the map. */
  private stations: Station[];
  /** The job NPCs on the map (their balls are in the World). */
  private jobNpcs: { id: string; job: JobId; x: number; y: number; radius: number }[] = [];
  private wizards: { x: number; y: number; radius: number }[] = [];
  /** The dev board, the news board and the boss boards, on the map of the town. */
  private boards: ReturnType<typeof mapBoards>;
  /** What else E can do for a player (quests). It goes before a job NPC at the same distance. */
  extraActions: (player: Ball) => KeyAction[] = () => [];

  constructor(map: GameMap, random: Random) {
    this.fishing = new FishingWaters(map, random);
    this.forest = new Forest(random);
    this.fixedSpots = mapWorkObjects(map).map(({ job, x, y, radius }) => ({ job, x, y, radius }));
    this.stations = mapStations(map);
    this.boards = mapBoards(map);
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

  /** A Wizard was spawned: E within WIZARD_RANGE of it opens its shop. */
  addWizard(wizard: { x: number; y: number; radius: number }): void {
    this.wizards.push(wizard);
  }

  /** The job NPCs were spawned: E near one makes it explain its job. */
  addJobNpc(npc: { id: string; job: JobId; x: number; y: number; radius: number }): void {
    this.jobNpcs.push(npc);
  }

  /** The action key E: passed to the job the player is doing. Otherwise a press does the nearest action. */
  key(player: Ball, pressed: boolean): void {
    if (this.jobs.isWorking(player.id)) this.jobs.key(player, pressed);
    else if (pressed) this.nearestAction(player)?.act();
  }

  /** What E does for a player here ("Press E to talk"), or null: nothing, or it is doing a job. */
  hint(player: Ball): string | null {
    return this.jobs.isWorking(player.id) ? null : (this.nearestAction(player)?.hint ?? null);
  }

  /** Can the job of a work spot start now (no stump, nobody else busy there)? */
  private isFree(spot: WorkSpot): boolean {
    if (spot.job === "fishing") return this.fishing.isFree(spot);
    return spot.job !== "woodcutting" || this.forest.isFree(spot);
  }

  /**
   * What E does for a player that is not doing a job. It acts on the nearest of the work spots,
   * supply and deposit objects and job NPCs within JOB_START_RANGE of their edge, and Wizards
   * within WIZARD_RANGE (center to center): starting the job, using the object, the NPC
   * explaining its job, or opening the dev board or the Wizard's shop.
   */
  private nearestAction(player: Ball): KeyAction | undefined {
    const options: KeyAction[] = this.extraActions(player);
    const spot = this.jobs.nearestSpot(player);
    if (spot) {
      options.push({
        distance: distanceToSpot(player, spot),
        hint: this.isFree(spot) ? jobHint(spot.job) : null,
        act: () => this.jobs.start(player, spot),
      });
    }
    for (const station of this.stations) {
      options.push({
        distance: distanceToSpot(player, station),
        hint: stationHint(station),
        act: () => {
          const event = useStation(player, station);
          if (event) this.jobs.tell(player.id, event);
        },
      });
    }
    for (const npc of this.jobNpcs) {
      options.push({
        distance: distanceToSpot(player, npc),
        hint: TALK_HINT,
        act: () => {
          tutorialTalked((player.tutorial ??= {}), npc.job);
          this.jobs.tell(player.id, { type: "speech", npcId: npc.id, text: JOB_NPCS[npc.job].speech });
        },
      });
    }
    for (const board of this.boards) {
      options.push({ distance: distanceToSpot(player, board), hint: board.hint, act: () => this.jobs.tell(player.id, { type: "board", board: board.kind }) });
    }
    // In its first steps a player has no shop yet: the Wizard only talks (see Newcomers).
    for (const wizard of player.tutorial?.newcomer ? [] : this.wizards) {
      if (Math.hypot(player.x - wizard.x, player.y - wizard.y) > WIZARD_RANGE) continue;
      options.push({
        distance: Math.min(distanceToSpot(player, wizard), JOB_START_RANGE),
        hint: SHOP_HINT,
        act: () => this.jobs.tell(player.id, { type: "shop" }),
      });
    }
    return options.filter((o) => o.distance <= JOB_START_RANGE).sort((a, b) => a.distance - b.distance)[0];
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
