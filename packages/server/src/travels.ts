import { SCREEN_FADE_MS, NEWCOMER_RECALL_NOTICE, RECALL_MS, ARENA_STAY_NOTICE, DOORS, ARENA_NOTICES, DOOR_RADIUS, type Door } from "@prymoris/shared";
import type { Ball } from "./ball";
import { mustStay } from "./arena";
import { distanceToSpot } from "./jobs";
import type { KeyAction } from "./jobGames";
import type { World } from "./world";

/** Players that leave where they are: through a door, with a recall, or into and out of a private battle. Game moves them. */
export class Travels {
  /** Players that went through a door with E, until Game takes them through (see takeDoorPass). */
  private doorPasses = new Map<string, Door>();

  constructor(
    private balls: Map<string, Ball>,
    private world: Pick<World, "mapId" | "doorHint" | "tell" | "jobs">,
  ) {}

  /** E at a door of this map (see Insides of houses in docs/DESIGN.md): Game takes the player through it (see takeDoorPass). */
  doorActions(player: Ball): KeyAction[] {
    return DOORS.filter((door) => door.from === this.world.mapId).map((door) => ({
      distance: distanceToSpot(player, { x: door.x, y: door.y, radius: DOOR_RADIUS }),
      hint: this.world.doorHint(door),
      act: () => {
        if (this.mayLeave(player)) this.doorPasses.set(player.id, door);
      },
    }));
  }

  /** Can this player leave where it is? Not during a match or right after a hit in the arena: then it is told so. */
  mayLeave(player: Ball): boolean {
    if (player.fighting) {
      this.world.tell(player.id, ARENA_NOTICES.fighting);
      return false;
    }
    if (!mustStay(player, this.world.mapId)) return true;
    this.world.jobs.tell(player.id, { type: "notice", text: ARENA_STAY_NOTICE });
    return false;
  }

  /** The door a player just went through with E, if it did; it is forgotten here. */
  takeDoorPass(id: string): Door | undefined {
    const door = this.doorPasses.get(id);
    this.doorPasses.delete(id);
    return door;
  }

  /** A player leaves for another copy of this map (into or out of a private battle): its screen gets black. */
  startCrossing(id: string): void {
    const ball = this.balls.get(id);
    if (!ball || ball.isNpc || ball.crossing) return;
    ball.crossing = { phase: "out", ms: 0 };
    ball.vx = 0;
    ball.vy = 0;
    delete ball.recalling;
    this.world.jobs.tell(id, { type: "fade" });
  }

  isCrossing(id: string): boolean {
    return this.balls.get(id)?.crossing !== undefined;
  }

  /** The players whose screen is black now: Game moves them. */
  crossed(): string[] {
    return [...this.balls.values()].filter((b) => b.crossing?.phase === "out" && b.crossing.ms >= SCREEN_FADE_MS).map((b) => b.id);
  }

  /** A player starts a recall, to a place in the starter town (otherwise its player spawn). Walking (in a movement step after this) or damage stops it. */
  startRecall(id: string, to?: { x: number; y: number }): void {
    const ball = this.balls.get(id);
    if (!ball || ball.isNpc || ball.recalling || ball.crossing || !this.mayLeave(ball)) return;
    if (ball.tutorial?.newcomer) {
      this.world.tell(id, NEWCOMER_RECALL_NOTICE);
      return;
    }
    ball.recalling = { ms: 0, fromSeq: ball.steps?.at(-1)?.seq ?? ball.inputSeq, ...(to ? { to } : {}) };
  }

  /** Takes the players whose recall is done out of this world. */
  takeRecalled(): Ball[] {
    const done = [...this.balls.values()].filter((b) => b.recalling && b.recalling.ms >= RECALL_MS);
    for (const b of done) this.balls.delete(b.id);
    return done;
  }

  /** Recalls and black screens go on. */
  tick(players: readonly Ball[], dtMs: number): void {
    for (const p of players) {
      if (p.recalling) p.recalling.ms += dtMs;
      if (!p.crossing) continue;
      p.crossing.ms += dtMs;
      if (p.crossing.phase === "in" && p.crossing.ms >= SCREEN_FADE_MS) delete p.crossing;
    }
  }
}
