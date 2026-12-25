import { ALDOUS, ALDOUS_WALK, HOMECOMING_SPOTS, HOMECOMING_WALKS, MOVE_SPEED, PLUNDER_WALKS, groupDelays, pointAlong, polylineLength, type Point } from "@prymoris/shared";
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
/** Who walks: Aldous with Linne, the village to the wreck, or the village with the crates home. */
type WalkKind = "aldous" | "toWreck" | "home";

/** A part of a walk: along a line, or standing still (`inside`: in a house, where nobody sees it). */
type Stage = ({ line: readonly Point[] } | { waitMs: number; inside?: boolean }) & { then?: (s: FortyPacesState) => void };

interface Walker {
  id: string;
  name: string;
  stages: Stage[];
  /** How far it is in its first stage: units along the line (below 0: it leaves a bit later), or ms. */
  along: number;
}

interface Walk {
  kind: WalkKind;
  walkers: Walker[];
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
  private walks = new Map<string, Walk>();
  private world: QuestWorld;

  constructor(world: QuestWorld) {
    this.world = world;
  }

  isOn(playerId: string): boolean {
    return this.walks.has(playerId);
  }

  isGoingHome(playerId: string): boolean {
    return this.walks.get(playerId)?.kind === "home";
  }

  startAldous(playerId: string): void {
    this.start(playerId, "aldous", [{ name: ALDOUS, stages: ALDOUS_STAGES }]);
  }

  /** The whole village goes to the wreck, and does not wait for the player. Who is there waits for the others. */
  startToWreck(playerId: string): void {
    const delays = groupDelays(PLUNDER_WALKS);
    this.start(playerId, "toWreck", Object.entries(PLUNDER_WALKS).map(([name, line]) => ({ name, delay: delays[name], stages: [{ line }, { waitMs: Infinity }] })));
  }

  /**
   * The whole village goes home from the wreck, and does not wait for the player. They stay there until the sea comes.
   * Who is still on the way to the wreck turns around.
   */
  startHome(playerId: string): void {
    const delays = groupDelays(HOMECOMING_WALKS);
    const onTheWay = this.walks.get(playerId)?.walkers ?? [];
    const people = Object.entries(HOMECOMING_WALKS).map(([name, way]) => {
      const walker = onTheWay.find((w) => w.name === name);
      const turns = walker && "line" in walker.stages[0];
      return { name, delay: turns ? 0 : delays[name], stages: [{ line: turns ? wayBack(name, walker.along) : way }, { waitMs: Infinity }] };
    });
    this.start(playerId, "home", people);
  }

  private start(playerId: string, kind: WalkKind, people: readonly { name: string; delay?: number; stages: readonly Stage[] }[]): void {
    this.stop(playerId);
    const walkers = people.map(({ name, delay = 0, stages }) => {
      const first = stages[0] as { line: readonly Point[] };
      return { id: this.world.spawnFriendly(name, first.line[0].x, first.line[0].y), name, stages: [...stages], along: -delay };
    });
    this.walks.set(playerId, { kind, walkers });
  }

  stop(playerId: string): void {
    for (const w of this.walks.get(playerId)?.walkers ?? []) this.world.remove(w.id);
    this.walks.delete(playerId);
  }

  /** The walkers this player does not see: those of others, and who is in a house. */
  hidden(playerId: string): string[] {
    return [...this.walks].flatMap(([owner, { walkers }]) => walkers.filter((w) => owner !== playerId || isInside(w)).map((w) => w.id));
  }

  /** The walks of players that are gone end. */
  forgetGone(): void {
    for (const id of [...this.walks.keys()]) if (!this.world.ball(id)) this.stop(id);
  }

  /** Everybody that walks for this player goes on. */
  tick(player: Ball, s: FortyPacesState, dtMs: number): void {
    const walk = this.walks.get(player.id);
    if (!walk) return;
    const { kind, walkers } = walk;
    for (const w of walkers) this.advance(w, s, dtMs);
    if (kind === "toWreck" && walkers.every((w) => !("line" in w.stages[0]))) {
      // Everybody is there: from now on they stand at their spots at the wreck (see whereIs).
      s.left = true;
      this.stop(player.id);
      return;
    }
    const left = walkers.filter((w) => w.stages.length > 0);
    for (const w of walkers) if (w.stages.length === 0) this.world.remove(w.id);
    if (left.length > 0) this.walks.set(player.id, { kind, walkers: left });
    else this.walks.delete(player.id);
  }

  private advance(w: Walker, s: FortyPacesState, dtMs: number): void {
    const ball = this.world.ball(w.id);
    const stage = w.stages[0];
    if (!ball || !stage) return;
    if ("line" in stage) {
      w.along += (MOVE_SPEED * dtMs) / 1000;
      const to = pointAlong(stage.line, w.along);
      ball.x = to.x;
      ball.y = to.y;
      if (w.along < polylineLength(stage.line)) return;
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

/** The way home for who went this far along its way to the wreck. */
function wayBack(name: string, along: number): Point[] {
  const way = PLUNDER_WALKS[name];
  const passed = way.filter((_, i) => i > 0 && polylineLength(way.slice(0, i + 1)) < along);
  const { x, y } = HOMECOMING_SPOTS[name];
  return [pointAlong(way, along), ...passed.reverse(), { x, y }];
}
