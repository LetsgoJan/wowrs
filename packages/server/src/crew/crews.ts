import { CREW_INFO, CREW_MAPS, CREW_PLACES, JOB_LEAVE_RANGE, MAX_CREW, MIN_CREW, NO_INPUT, allStyles, emptyInventory, SPELL_LOCKED_NOTICE, capitalize, perElement, xpForLevel, type CrewJobId, type MapId } from "@prymoris/shared";
import { distanceToSpot } from "../jobs";
import type { RepeatXp } from "../repeatXp";
import { World, type Random } from "../world";
import { Helper, createBot } from "./bots";
import type { CrewJob } from "./crewJob";
import { createCrewJob } from "./createCrewJob";
import type { CrewResult } from "./crewStore";
import { XpLimit } from "./xpLimit";

/** A crew job that is going on: its own field, with its players. */
class CrewRun {
  readonly world: World;
  readonly job: CrewJob;
  private helpers: Helper[] = [];
  private startedAt = Date.now();

  constructor(
    readonly kind: CrewJobId,
    ids: string[],
    helpers: number,
    random: Random,
  ) {
    const helperIds = Array.from({ length: helpers }, (_, i) => `helper-${i + 1}`);
    let job!: CrewJob;
    this.world = new World(random, CREW_MAPS[kind], "town", (questWorld) => [(job = createCrewJob(kind, questWorld, [...ids, ...helperIds]))]);
    this.job = job;
    for (const id of helperIds) {
      this.world.addPlayer(id, `Helper ${id.slice(-1)}`, { progress: { styleXp: allStyles(perElement(xpForLevel(10))), unlockedSpells: [CREW_INFO[kind].element], element: CREW_INFO[kind].element, mapId: "town", position: null, health: null, coins: 0, inventory: emptyInventory(), teleportUnlocked: false, scrollBought: false } });
      this.helpers.push(new Helper(id, this.world, job, createBot(job, id, "good", random)));
    }
  }

  /** The real players that are there. */
  players(): string[] {
    return [...this.world.homes.keys()].filter((id) => this.world.hasBall(id));
  }

  get size(): number {
    return this.players().length + this.helpers.length;
  }

  /** How it went; null when it never began. */
  result(): CrewResult | null {
    const { durationMs, tempoMs, topTempo, good, bad } = this.job.stats;
    if (durationMs === 0) return null;
    const helpers = new Set(this.helpers.map((h) => h.id));
    const players = [...this.job.got].filter(([id]) => !helpers.has(id)).map(([, { name, xp, durationMs }]) => ({ name, xp, durationMs }));
    return { job: this.kind, startedAt: this.startedAt, durationMs, helpers: helpers.size, averageTempo: Math.round((tempoMs / durationMs) * 100) / 100, topTempo: Math.round(topTempo * 100) / 100, good, bad, players };
  }

  moveHelpers(): void {
    for (const helper of this.helpers) helper.act();
  }
}

/** The crew jobs that are going on, and the players that wait for one (see Crew jobs in docs/DESIGN.md). */
export class Crews {
  readonly runs: CrewRun[] = [];
  readonly limit = new XpLimit();
  private finished: CrewResult[] = [];
  private waiting = new Map<CrewJobId, string[]>();
  /** Who waits at the place of its job: it stops waiting when it walks away. */
  private atPlace = new Set<string>();
  /** Crews whose screens are getting black. */
  private leaving: { job: CrewJobId; ids: string[]; helpers: number }[] = [];

  constructor(
    private maps: Record<MapId, World>,
    private random: Random,
    private repeatXp: RepeatXp,
  ) {}

  worlds(): World[] {
    return this.runs.map((run) => run.world);
  }

  /** The results of the jobs that ended since the last call; `all`: also of those that still go on (the server stops). */
  takeFinished(all = false): CrewResult[] {
    const results = [...this.finished, ...(all ? this.runs.flatMap((run) => run.result() ?? []) : [])];
    this.finished = [];
    return results;
  }

  /** The crew job a player is doing, or undefined. */
  jobOf(id: string): CrewJob | undefined {
    return this.runs.find((run) => run.world.hasBall(id))?.job;
  }

  /** Is this player on its way to a crew job? */
  takes(id: string): boolean {
    return this.leaving.some((crew) => crew.ids.includes(id));
  }

  /** A player wants to do a job: it waits for others, or the job starts (it waited already, or `helper`: with one of the server). */
  join(id: string, job: CrewJobId, helper = false, atPlace = false): void {
    const world = this.worldOf(id);
    const player = world?.player(id);
    if (!world || !player || player.crossing || player.fighting || player.watching || this.takes(id)) return;
    const { name, element } = CREW_INFO[job];
    if (player.element !== element) return world.tell(id, `You need ${capitalize(element)} for ${name}. ${SPELL_LOCKED_NOTICE}`);
    const others = this.waiting.get(job) ?? [];
    const again = others.includes(id);
    if (!again) {
      this.stopWaiting(id);
      this.waiting.set(job, [...(this.waiting.get(job) ?? []), id]);
    }
    if (atPlace) this.atPlace.add(id);
    const ids = this.waiting.get(job)!;
    if (helper || ids.length === MAX_CREW || (again && ids.length >= MIN_CREW)) return this.start(job, helper && ids.length < MAX_CREW ? 1 : 0);
    if (ids.length < MIN_CREW) world.tell(id, `${name}: you wait for somebody to join.`);
    else if (!again) for (const other of ids) this.worldOf(other)?.tell(other, `${name}: ${player.name} joined, you are with ${ids.length}. Anyone can start now.`);
  }

  /** A player leaves its crew job, or stops waiting for one. */
  leave(id: string): void {
    this.stopWaiting(id);
    this.runs.find((run) => run.world.hasBall(id))?.world.startCrossing(id);
  }

  /** Who waits for this job now. */
  waitingFor(job: CrewJobId): readonly string[] {
    return this.waiting.get(job) ?? [];
  }

  /** Does this player still stand where it waits? */
  private stillThere(id: string, job: CrewJobId): boolean {
    const player = this.worldOf(id)?.player(id);
    if (!player) return false;
    if (!this.atPlace.has(id) || distanceToSpot(player, CREW_PLACES[job]) <= JOB_LEAVE_RANGE) return true;
    this.atPlace.delete(id);
    this.worldOf(id)!.tell(id, `You no longer wait for ${CREW_INFO[job].name}.`);
    return false;
  }

  stopWaiting(id: string): void {
    this.atPlace.delete(id);
    for (const [job, ids] of this.waiting) this.waiting.set(job, ids.filter((other) => other !== id));
  }

  /** At the start of a tick of the game: crews come and go, and the helpers of the server choose what they do. */
  update(): void {
    for (const [job, ids] of this.waiting) this.waiting.set(job, ids.filter((id) => this.stillThere(id, job)));
    this.leaving = this.leaving.filter((crew) => {
      const there = crew.ids.filter((id) => this.worldOf(id));
      if (there.some((id) => !this.worldOf(id)!.crossed().includes(id))) return true;
      if (there.length + crew.helpers >= MIN_CREW && there.length > 0) this.begin(crew.job, there, crew.helpers);
      // The others are gone: back to where it stood.
      else for (const id of there) this.worldOf(id)!.putPlayer(this.worldOf(id)!.player(id)!);
      return false;
    });
    for (const run of [...this.runs]) {
      for (const id of run.world.crossed()) this.bringHome(run, id);
      const players = run.players();
      if (players.length === 0) {
        this.runs.splice(this.runs.indexOf(run), 1);
        const result = run.result();
        if (result) this.finished.push(result);
      } else if (run.size < MIN_CREW) {
        for (const id of players) {
          if (run.world.isCrossing(id)) continue;
          run.world.tell(id, "Your crew is gone. You keep the XP you earned.");
          run.world.startCrossing(id);
        }
      } else run.moveHelpers();
    }
  }

  private worldOf(id: string): World | undefined {
    return Object.values(this.maps).find((world) => world.hasBall(id));
  }

  private start(job: CrewJobId, helpers: number): void {
    const { element } = CREW_INFO[job];
    // Who went on doing something else meanwhile does not come along.
    const ids = this.waiting.get(job)!.filter((id) => {
      const player = this.worldOf(id)?.player(id);
      return player && player.element === element && !player.crossing && !player.fighting && !player.watching;
    });
    this.waiting.delete(job);
    if (ids.length + helpers < MIN_CREW) {
      for (const id of ids) this.worldOf(id)!.tell(id, `${CREW_INFO[job].name}: the others are not ready.`);
      return;
    }
    for (const id of ids) this.worldOf(id)!.startCrossing(id);
    this.leaving.push({ job, ids, helpers });
  }

  private begin(job: CrewJobId, ids: string[], helpers: number): void {
    const run = new CrewRun(job, ids, helpers, this.random);
    run.world.repeatXp = this.repeatXp;
    const real = new Set(ids.map((id) => this.worldOf(id)!.player(id)!.name));
    run.job.limit = (name, xp) => (real.has(name) ? this.limit.take(name, xp) : xp);
    for (const id of ids) {
      const from = this.worldOf(id)!;
      const ball = from.takePlayer(id)!;
      run.world.homes.set(id, { mapId: from.mapId, x: ball.x, y: ball.y });
      this.put(ball, from, run.world);
    }
    run.job.prepare();
    this.runs.push(run);
  }

  private bringHome(run: CrewRun, id: string): void {
    const home = run.world.homes.get(id)!;
    const ball = run.world.takePlayer(id)!;
    delete ball.footing;
    Object.assign(ball, { x: home.x, y: home.y });
    this.put(ball, run.world, this.maps[home.mapId]);
  }

  private put(ball: NonNullable<ReturnType<World["takePlayer"]>>, from: World, to: World): void {
    Object.assign(ball, { vx: 0, vy: 0, input: { ...NO_INPUT } });
    delete ball.aim;
    to.putPlayer(ball);
    for (const event of from.jobs.takeEvents(ball.id)) to.jobs.tell(ball.id, event);
  }
}
