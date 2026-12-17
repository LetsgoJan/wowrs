import { ALDOUS, ALDOUS_WALK, HOMECOMING_WALKS, MOVE_SPEED, VILLAGE_PLACE, pointAlong, polylineLength, type Point } from "@wowrs/shared";
import type { Ball } from "./ball";
import type { FortyPacesState } from "./fortyPacesState";
import type { QuestWorld } from "./quests";

/**
 * The people of "Forty Paces" that walk (see Quests in docs/DESIGN.md). Every player has its own: nobody else sees
 * them. They follow a fixed line, as fast as a player, and are gone when their player leaves this map.
 */

/** How long Aldous kneels at the beach, and how long he is in his house (ms). */
export const KNEEL_MS = 1500;
export const INSIDE_MS = 3000;
/** A walker waits this long for a player that stands in its way, and then goes on (ms). */
const PATIENCE_MS = 1500;

/** The village does not walk further ahead of the player than this (units). */
const COMPANY = 350;

/** A part of a walk: along a line, or standing still (`inside`: in a house, where nobody sees it). */
type Stage = ({ line: readonly Point[] } | { waitMs: number; inside?: boolean }) & { then?: (s: FortyPacesState) => void };

interface Walker {
  id: string;
  stages: Stage[];
  /** How far it is in its first stage: units along the line, or ms. */
  along: number;
  blockedMs: number;
  /** It walks together with its player, and waits for it. */
  together: boolean;
}

/** Aldous takes Linne from the beach to his house, and then goes to Maud. */
const ALDOUS_STAGES: readonly Stage[] = [
  { line: ALDOUS_WALK.toBeach },
  { waitMs: KNEEL_MS, then: (s) => (s.linne = "carried") },
  { line: ALDOUS_WALK.toHome, then: (s) => (s.linne = "home") },
  { waitMs: INSIDE_MS, inside: true },
  { line: ALDOUS_WALK.toMaud },
];

export class Walks {
  private walks = new Map<string, Walker[]>();
  private world: QuestWorld;

  constructor(world: QuestWorld) {
    this.world = world;
  }

  isOn(playerId: string): boolean {
    return this.walks.has(playerId);
  }

  startAldous(playerId: string): void {
    this.start(playerId, [{ name: ALDOUS, stages: ALDOUS_STAGES }], false);
  }

  /** The whole village goes home from the wreck, together with the player. They stay there until the sea comes. */
  startVillage(playerId: string): void {
    this.start(playerId, Object.entries(HOMECOMING_WALKS).map(([name, line]) => ({ name, stages: [{ line }, { waitMs: Infinity }] })), true);
  }

  private start(playerId: string, people: readonly { name: string; stages: readonly Stage[] }[], together: boolean): void {
    this.stop(playerId);
    const walkers = people.map(({ name, stages }) => {
      const first = stages[0] as { line: readonly Point[] };
      return { id: this.world.spawnFriendly(name, first.line[0].x, first.line[0].y), stages: [...stages], along: 0, blockedMs: 0, together };
    });
    this.walks.set(playerId, walkers);
  }

  stop(playerId: string): void {
    for (const w of this.walks.get(playerId) ?? []) this.world.remove(w.id);
    this.walks.delete(playerId);
  }

  /** The walkers this player does not see: those of others, and who is in a house. */
  hidden(playerId: string): string[] {
    return [...this.walks].flatMap(([owner, walkers]) => walkers.filter((w) => owner !== playerId || isInside(w)).map((w) => w.id));
  }

  /** The walks of players that are gone end. */
  forgetGone(): void {
    for (const id of [...this.walks.keys()]) if (!this.world.ball(id)) this.stop(id);
  }

  /** Everybody that walks for this player goes on. */
  tick(player: Ball, s: FortyPacesState, dtMs: number): void {
    const walkers = this.walks.get(player.id);
    if (!walkers) return;
    for (const w of walkers) this.advance(w, player, s, dtMs);
    const left = walkers.filter((w) => w.stages.length > 0);
    for (const w of walkers) if (w.stages.length === 0) this.world.remove(w.id);
    if (left.length > 0) this.walks.set(player.id, left);
    else this.walks.delete(player.id);
  }

  private advance(w: Walker, player: Ball, s: FortyPacesState, dtMs: number): void {
    const ball = this.world.ball(w.id);
    const stage = w.stages[0];
    if (!ball || !stage) return;
    if ("line" in stage) {
      if (w.together && tooFarAhead(ball, player)) return;
      const along = w.along + (MOVE_SPEED * dtMs) / 1000;
      const to = pointAlong(stage.line, along);
      if (inTheWay(ball, to, player) && w.blockedMs < PATIENCE_MS) {
        w.blockedMs += dtMs;
        return;
      }
      if (!inTheWay(ball, to, player)) w.blockedMs = 0;
      w.along = along;
      ball.x = to.x;
      ball.y = to.y;
      if (along < polylineLength(stage.line)) return;
    } else {
      w.along += dtMs;
      if (w.along < stage.waitMs) return;
    }
    stage.then?.(s);
    w.stages.shift();
    w.along = 0;
  }
}

function isInside(w: Walker): boolean {
  const stage = w.stages[0];
  return stage !== undefined && "inside" in stage && stage.inside === true;
}

/** Is this walker far from the player, and nearer to the village? */
function tooFarAhead(ball: Ball, player: Ball): boolean {
  const toVillage = (b: Ball) => Math.hypot(b.x - VILLAGE_PLACE.x, b.y - VILLAGE_PLACE.y);
  return Math.hypot(ball.x - player.x, ball.y - player.y) > COMPANY && toVillage(ball) < toVillage(player);
}

/** Would this step bring a walker closer to a player that it touches? */
function inTheWay(from: Ball, to: Point, player: Ball): boolean {
  const after = Math.hypot(player.x - to.x, player.y - to.y);
  return after < from.radius + player.radius && after < Math.hypot(player.x - from.x, player.y - from.y);
}
