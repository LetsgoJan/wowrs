import { obstaclesNear, blocksWay, SHOOTING_SLOW_PERCENT, mapForNewcomer, DEBUG_FAST_FACTOR, MAX_LATE_STEPS, MOVE_SPEED, MOVE_STEP_MS, TICK_MS, stepPlayer, type MoveInput } from "@prymoris/shared";
import type { Ball } from "./ball";
import { unstoppable } from "./bossItems";
import { isWalking } from "./altarUnlocks";
import { floorSpeedFactor } from "./hazards";
import { playerSpeedFactor, spares } from "./npcBehaviour";
import type { JobSystems } from "./jobGames";
import type { World } from "./world";

/** How players move: the steps they send run in order, and never more of them than the time allows. */
export class PlayerMovement {
  constructor(
    private balls: ReadonlyMap<string, Ball>,
    private world: Pick<World, "map" | "hiddenFrom" | "stopUnlocking"> & { isShooting(player: Ball): boolean },
    private work: JobSystems,
    /** What is round and stands still (see World). */
    private obstacles: readonly { x: number; y: number; radius: number }[],
  ) {}

  /** A player that was just added goes on counting the movement steps of its ball from before. */
  continueSteps(id: string, before: Ball): void {
    const ball = this.balls.get(id);
    if (!ball) return;
    ball.inputSeq = before.inputSeq;
    ball.steps = before.steps;
    ball.stepBudget = before.stepBudget;
    ball.input = before.input;
  }

  /**
   * A movement step arrived for a player: the keys held in step `seq` at the client. Steps run in
   * order in tick (one per MOVE_STEP_MS that passes); a step with a number that already arrived is
   * ignored. At most MAX_LATE_STEPS + one tick of steps wait; older ones are dropped.
   */
  setInput(id: string, input: MoveInput, seq: number): void {
    const ball = this.balls.get(id);
    if (!ball || ball.isNpc) return;
    const steps = (ball.steps ??= []);
    const last = steps.at(-1)?.seq ?? ball.inputSeq;
    if (seq <= last) return;
    const { up, down, left, right } = input;
    steps.push({ seq, input: { up, down, left, right } });
    const max = MAX_LATE_STEPS + TICK_MS / MOVE_STEP_MS;
    while (steps.length > max) ball.inputSeq = steps.shift()!.seq;
  }

  /**
   * Runs the movement steps that arrived for the players, but never more than the time that has
   * passed allows (plus MAX_LATE_STEPS that arrived late), so nobody can walk faster.
   */
  runSteps(players: readonly Ball[], npcs: readonly Ball[], dtMs: number, frozen: ReadonlySet<string>): void {
    const perTick = dtMs / MOVE_STEP_MS;
    for (const p of players) {
      p.stepBudget = Math.min((p.stepBudget ?? 0) + perTick, MAX_LATE_STEPS + perTick);
      const steps = p.steps ?? [];
      // A tiny margin against rounding: 50 / (50 / 3) is not exactly 3.
      const count = Math.min(steps.length, Math.floor(p.stepBudget + 1e-6));
      if (count === 0) continue;
      p.stepBudget = Math.max(0, p.stepBudget - count);
      const factor = frozen.has(p.id) ? 0 : this.speedFactor(p, npcs);
      const hidden = this.world.hiddenFrom(p.id);
      const map = mapForNewcomer(this.world.map, p.tutorial?.newcomer);
      const reach = (count * MOVE_SPEED * Math.max(1, factor) * MOVE_STEP_MS) / 1000;
      const obstacles = obstaclesNear(p, reach, this.obstacles, npcs.filter((npc) => blocksWay(npc) && !hidden.has(npc.id) && !spares(npc.brain, p)));
      for (const step of steps.splice(0, count)) {
        stepPlayer(p, step.input, obstacles, map, factor);
        this.work.moved(p, step.input);
        p.input = step.input;
        p.inputSeq = step.seq;
        if (p.recalling && step.seq > p.recalling.fromSeq && isWalking(p)) delete p.recalling;
        if (p.unlocking && step.seq > p.unlocking.fromSeq && isWalking(p)) this.world.stopUnlocking(p);
      }
    }
  }

  /** How fast a player moves now, as a factor of MOVE_SPEED: slows from NPCs, snow and shooting, debug fast; 0 while frozen. */
  speedFactor(player: Ball, npcs: readonly Ball[]): number {
    if (player.frozenMs !== undefined || player.crossing || player.countdown) return 0;
    const shooting = this.world.isShooting(player) ? 1 - SHOOTING_SLOW_PERCENT / 100 : 1;
    const slows = unstoppable(player) ? 1 : playerSpeedFactor(player.id, npcs) * floorSpeedFactor(player, this.world.map) * (player.footing ?? 1);
    return slows * shooting * (player.debugFast && !player.fighting ? DEBUG_FAST_FACTOR : 1);
  }
}
