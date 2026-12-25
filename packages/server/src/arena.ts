import { ARENA_COUNTDOWN_MS, ARENA_SAFE_MS, ARENA_STAY_MS, inArena, type MapId } from "@prymoris/shared";
import { setBalanced, type Ball } from "./ball";

/** The arena (see Arena in docs/DESIGN.md): the only place where players can hurt each other. */

/** Can these two players hurt each other now? Both in the arena, and none of them just came in. */
export function rivals(mapId: MapId, a: Ball, b: Ball): boolean {
  if (a.id === b.id || a.isNpc || b.isNpc) return false;
  if (a.shielded || b.shielded || a.watching || b.watching) return false;
  return inArena(mapId, a.x, a.y) && inArena(mapId, b.x, b.y);
}

/** A player is put somewhere: in the arena nothing can hurt it at first, and elsewhere it leaves the fight behind. */
export function arriveInArena(ball: Ball, mapId: MapId): void {
  delete ball.rival;
  endProtection(ball);
  if (!inArena(mapId, ball.x, ball.y)) {
    setBalanced(ball, false);
    delete ball.fighting;
    delete ball.stake;
    return;
  }
  ball.arenaSafeMs = ARENA_SAFE_MS;
  ball.shielded = true;
}

/** A duel or ranked match begins for this player: it stands still, and nothing hurts it, until the countdown is over. */
export function startCountdown(ball: Ball): void {
  ball.fighting = true;
  ball.countdown = true;
  ball.arenaSafeMs = ARENA_COUNTDOWN_MS;
  ball.shielded = true;
}

/** A player that just came in attacks, or its time is over: it can be hurt. */
export function endProtection(ball: Ball): void {
  if (ball.arenaSafeMs === undefined) return;
  delete ball.arenaSafeMs;
  delete ball.countdown;
  delete ball.shielded;
}

/** Was this player hit by another one so recently that it cannot leave the arena yet? */
export function mustStay(ball: Ball, mapId: MapId): boolean {
  return ball.rival !== undefined && ball.rival.msAgo < ARENA_STAY_MS && inArena(mapId, ball.x, ball.y);
}

/** Time goes on for who was hit in the arena or just came in. */
export function tickArena(players: readonly Ball[], dtMs: number): void {
  for (const p of players) {
    if (p.rival) p.rival.msAgo += dtMs;
    if (p.arenaSafeMs === undefined) continue;
    p.arenaSafeMs -= dtMs;
    if (p.arenaSafeMs <= 0) endProtection(p);
  }
}
