import { MOVE_STEP_MS, NO_INPUT, TICK_MS, type CrewPoint, type MoveInput } from "@prymoris/shared";
import type { Ball } from "../../ball";
import type { World } from "../../world";
import type { CrewJob } from "../crewJob";

/** What a bot does in this tick. */
export interface Moves {
  /** Walks to this place (null: it stands still). */
  to?: CrewPoint | null;
  /** Holds the action key. */
  key?: boolean;
  /** Holds the mouse button here. */
  aim?: CrewPoint | null;
}

/** A player of the server: it does its job with the same keys as everybody. */
export interface Bot {
  act(me: Ball, now: number): Moves;
}

const STEPS = Math.round(TICK_MS / MOVE_STEP_MS);

export function inputTo(from: CrewPoint, to: CrewPoint | null | undefined, near = 6): MoveInput {
  if (!to || Math.hypot(to.x - from.x, to.y - from.y) < near) return { ...NO_INPUT };
  const a = Math.round(Math.atan2(to.y - from.y, to.x - from.x) / (Math.PI / 4)) * (Math.PI / 4);
  return { left: Math.cos(a) < -0.3, right: Math.cos(a) > 0.3, up: Math.sin(a) < -0.3, down: Math.sin(a) > 0.3 };
}

/** Lets a bot play as one of the players of a crew. */
export class Helper {
  private seq = 0;
  private pressed = false;

  constructor(
    readonly id: string,
    private world: World,
    private job: CrewJob,
    private bot: Bot,
  ) {}

  act(): void {
    const me = this.world.player(this.id);
    if (!me) return;
    const moves = this.bot.act(me, this.world.time);
    const input = inputTo(me, moves.to);
    for (let i = 0; i < STEPS; i++) this.world.setInput(this.id, input, ++this.seq);
    const key = moves.key === true;
    if (key !== this.pressed) this.job.key(this.id, (this.pressed = key));
    if (moves.aim !== undefined) this.job.aim(this.id, moves.aim);
  }
}
