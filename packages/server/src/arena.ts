import { ARENA_SAFE_MS, ARENA_STAY_MS, inArena, type MapId } from "@wowrs/shared";
import type { Ball } from "./ball";
import { touching } from "./combat";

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
  if (!inArena(mapId, ball.x, ball.y)) return;
  ball.arenaSafeMs = ARENA_SAFE_MS;
  ball.shielded = true;
}

/** A player that just came in attacks, or its time is over: it can be hurt. */
export function endProtection(ball: Ball): void {
  if (ball.arenaSafeMs === undefined) return;
  delete ball.arenaSafeMs;
  delete ball.shielded;
}

/** Was this player hit by another one so recently that it cannot leave the arena yet? */
export function mustStay(ball: Ball, mapId: MapId): boolean {
  return ball.rival !== undefined && ball.rival.msAgo < ARENA_STAY_MS && inArena(mapId, ball.x, ball.y);
}

/** Before the fights of a tick: time goes on, and who walks into another player with melee attacks it. */
export function tickArena(players: readonly Ball[], mapId: MapId, dtMs: number): void {
  for (const p of players) {
    if (p.rival) p.rival.msAgo += dtMs;
    if (p.arenaSafeMs === undefined) continue;
    p.arenaSafeMs -= dtMs;
    const { up, down, left, right } = p.input;
    const attacks =
      p.style === "melee" &&
      (up || down || left || right) &&
      players.some((o) => o !== p && !o.watching && inArena(mapId, o.x, o.y) && touching(p, o));
    if (p.arenaSafeMs <= 0 || attacks) endProtection(p);
  }
}
