import {
  JOBS,
  JOB_LEAVE_RANGE,
  JOB_START_RANGE,
  jobBlocker,
  levelForXp,
  type Element,
  type JobId,
  type JobView,
} from "@wowrs/shared";
import type { Ball } from "./ball";

/** Jobs: work spots, the minigames being played and their rewards (see Jobs in docs/DESIGN.md). */

/** Where a job is done: a round spot in the world. */
export interface WorkSpot {
  job: JobId;
  x: number;
  y: number;
  radius: number;
}

/** How an attempt ends: a success, a fail, or null while it goes on. */
export type JobOutcome = "success" | "fail" | null;

/** One attempt at a job's minigame, by one player. */
export interface JobGame {
  /** Advances the minigame by dtMs; returns how it ended, or null while it goes on. */
  tick(dtMs: number, player: Ball): JobOutcome;
  /** The action key E was pressed (true) or released (false). */
  key(pressed: boolean, player: Ball): JobOutcome;
  /** What the player sees of it. */
  view(): JobView;
  /** The player walks away from the work spot for this job (ice sawing): it has its own rule for that. */
  readonly roams?: boolean;
  /** The player ran into the work spot: `angle` is the direction from its center to the point of contact. */
  bump?(angle: number, player: Ball): JobOutcome;
  /** Called once when the attempt is over: with its outcome, or "stopped" (the player walked away, ...). */
  end?(outcome: "success" | "fail" | "stopped"): void;
}

/** Starts an attempt at a work spot; null when it cannot start there now (e.g. a tree that is a stump). */
export type JobFactory = (spot: WorkSpot, player: Ball) => JobGame | null;

/** Jobs that start by running into their work spot (mining), not by E. */
const STARTED_BY_BUMP: readonly JobId[] = ["mining"];

/** Something a player is told about its jobs. */
export type JobEvent = { type: "notice"; text: string } | { type: "reward"; job: JobId; xp: number; coins: number };

/** Distance between the edge of a ball and the edge of a work spot (negative when they overlap). */
export function distanceToSpot(ball: Ball, spot: WorkSpot): number {
  return Math.hypot(ball.x - spot.x, ball.y - spot.y) - ball.radius - spot.radius;
}

/** Gives a player the reward of a successful attempt: the job's XP to its element, and its coins. */
export function rewardJob(ball: Ball, job: JobId): void {
  const info = JOBS[job];
  ball.elementXp[info.element] += info.xp;
  ball.coins = (ball.coins ?? 0) + info.coins;
}

interface ActiveJob {
  spot: WorkSpot;
  /** The active element when it started: switching element stops the job. */
  element: Element;
  game: JobGame;
}

/** The jobs of one map: who is doing what, and what to tell them. */
export class Jobs {
  private active = new Map<string, ActiveJob>();
  private events = new Map<string, JobEvent[]>();

  constructor(
    /** The work spots now (some come and go, like the bubble spots of fishing). */
    readonly spots: () => readonly WorkSpot[],
    private factories: Partial<Record<JobId, JobFactory>>,
  ) {}

  /**
   * The action key E: passed to the job the player is doing; otherwise a press starts the job of
   * the nearest work spot within JOB_START_RANGE (when its factory starts by E).
   */
  key(player: Ball, pressed: boolean): void {
    const current = this.active.get(player.id);
    if (current) {
      this.finish(player, current.game.key(pressed, player));
      return;
    }
    if (!pressed) return;
    const spot = this.spots()
      .filter((s) => this.factories[s.job] && !STARTED_BY_BUMP.includes(s.job) && distanceToSpot(player, s) <= JOB_START_RANGE)
      .sort((a, b) => distanceToSpot(player, a) - distanceToSpot(player, b))[0];
    if (spot) this.start(player, spot);
  }

  /** Starts the job of a work spot for a player, if it may: otherwise it is told why not. */
  start(player: Ball, spot: WorkSpot): boolean {
    if (this.active.has(player.id)) return false;
    const factory = this.factories[spot.job];
    if (!factory) return false;
    const info = JOBS[spot.job];
    const blocker = jobBlocker(spot.job, player.element, levelForXp(player.elementXp[info.element]));
    if (blocker) {
      this.tell(player.id, { type: "notice", text: blocker });
      return false;
    }
    const game = factory(spot, player);
    if (!game) return false;
    this.active.set(player.id, { spot, element: player.element, game });
    return true;
  }

  /**
   * Advances every job. A job stops (failing, without reward) when its player is gone (died,
   * teleported, left), walked away from the work spot or switched element.
   */
  tick(players: ReadonlyMap<string, Ball>, dtMs: number): void {
    for (const [id, job] of this.active) {
      const player = players.get(id);
      const walkedAway = !job.game.roams && player !== undefined && distanceToSpot(player, job.spot) > JOB_LEAVE_RANGE;
      if (!player || player.isNpc || player.element !== job.element || walkedAway) {
        this.active.delete(id);
        job.game.end?.("stopped");
        continue;
      }
      this.finish(player, job.game.tick(dtMs, player));
    }
  }

  /**
   * The player started touching a work spot while moving towards it (see Mining in docs/DESIGN.md):
   * passed to the job it is doing there, or it starts the job of that spot first.
   */
  bump(player: Ball, spot: WorkSpot, angle: number): void {
    let current = this.active.get(player.id);
    if (!current) {
      if (!STARTED_BY_BUMP.includes(spot.job) || !this.start(player, spot)) return;
      current = this.active.get(player.id)!;
    }
    if (current.spot.x !== spot.x || current.spot.y !== spot.y || !current.game.bump) return;
    this.finish(player, current.game.bump(angle, player));
  }

  /** Is this player doing a job? */
  isWorking(id: string): boolean {
    return this.active.has(id);
  }

  /** What the player sees of the job it is doing, or null. */
  view(id: string): JobView | null {
    return this.active.get(id)?.game.view() ?? null;
  }

  /** What to tell a player since the previous call. */
  takeEvents(id: string): JobEvent[] {
    const events = this.events.get(id) ?? [];
    this.events.delete(id);
    return events;
  }

  private tell(id: string, event: JobEvent): void {
    const list = this.events.get(id) ?? [];
    list.push(event);
    this.events.set(id, list);
  }

  private finish(player: Ball, outcome: JobOutcome): void {
    if (!outcome) return;
    const job = this.active.get(player.id);
    this.active.delete(player.id);
    job?.game.end?.(outcome);
    if (outcome === "success" && job) {
      rewardJob(player, job.spot.job);
      const info = JOBS[job.spot.job];
      this.tell(player.id, { type: "reward", job: job.spot.job, xp: info.xp, coins: info.coins });
    }
  }
}
