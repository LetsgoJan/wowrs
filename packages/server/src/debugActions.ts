import { cloneStyleXp, DEBUG_STRONG_FACTOR, MAX_LEVEL, levelForXp, xpForLevel, type Element } from "@prymoris/shared";
import { setStyleXp, updatePlayerStats, type Ball } from "./ball";
import type { World } from "./world";

/** The debug keys and buttons (off in production, see handleMessage.ts). */
export class DebugActions {
  constructor(
    private balls: ReadonlyMap<string, Ball>,
    private world: Pick<World, "jobs">,
  ) {}

  /**
   * Debug: moves the active element of a player in its active combat style one level up or down, by setting its XP
   * to the start of that level. Stays within level 1 to MAX_LEVEL.
   */
  changeLevel(id: string, change: 1 | -1): void {
    const ball = this.balls.get(id);
    if (!ball || ball.isNpc || !ball.styleXp) return;
    const xp = cloneStyleXp(ball.styleXp);
    const level = levelForXp(xp[ball.style][ball.element]) + change;
    if (level < 1 || level > MAX_LEVEL) return;
    xp[ball.style][ball.element] = xpForLevel(level);
    setStyleXp(ball, xp);
    updatePlayerStats(ball);
  }

  /** Debug: heals a player to max health. */
  heal(id: string): void {
    const ball = this.balls.get(id);
    if (!ball || ball.isNpc || ball.fighting) return;
    ball.health = ball.maxHealth;
  }

  /** Debug: the active element of a player, also far from a Wizard and without its spell. */
  setElement(id: string, element: Element): void {
    const player = this.balls.get(id);
    if (!player || player.isNpc) return;
    player.element = element;
    updatePlayerStats(player);
  }

  /** Debug: gives a player coins. */
  giveCoins(id: string, coins: number): void {
    const ball = this.balls.get(id);
    if (ball && !ball.isNpc) ball.coins = (ball.coins ?? 0) + coins;
  }

  /** Debug: switches walking DEBUG_FAST_FACTOR times faster on or off for a player. */
  toggleFast(id: string): void {
    const ball = this.balls.get(id);
    if (!ball || ball.isNpc) return;
    ball.debugFast = !ball.debugFast;
  }

  /** Debug: switches dealing DEBUG_STRONG_FACTOR times more damage on or off for a player, and tells it. */
  toggleStrong(id: string): void {
    const ball = this.balls.get(id);
    if (!ball || ball.isNpc) return;
    ball.debugStrong = !ball.debugStrong;
    this.world.jobs.tell(id, { type: "questNews", text: `${DEBUG_STRONG_FACTOR}x damage: ${ball.debugStrong ? "on" : "off"}` });
  }
}
