import {
  MOVE_STEP_MS,
  NO_INPUT,
  FRELYORD_MAP,
  NPC_TYPES,
  mapObstacles,
  obstaclesNear,
  keepAshore,
  stepPlayer,
  blocksWay,
  type BallState,
  type Circle,
  type GameMap,
  wears, type Equipment,
  type MoveInput,
  type Mover,
  type Tide,
} from "@prymoris/shared";

/**
 * Client-side prediction of the own ball, so moving responds right away instead of after a
 * round trip to the server.
 *
 * Movement runs in fixed steps (MOVE_STEP_MS) with the same code as the server (stepPlayer).
 * Every step is numbered and sent to the server, which runs each step exactly once. Every state
 * from the server says which step it ran last; the prediction then starts again from the server's
 * position and velocity and runs the steps the server has not run yet again. When nothing
 * unexpected happened (an NPC in the way, a slow, freezing) that gives exactly the same position;
 * otherwise the difference with what was shown is not jumped over but glides away.
 */

/** A difference with the server fades out with this time constant (ms). */
export const CORRECTION_MS = 100;
/** A larger difference (e.g. after a respawn) is not glided over but jumped. */
export const SNAP_DISTANCE = 60;
/** At most this many steps are remembered (a server that stops answering cannot fill memory). */
const MAX_HISTORY = 300;
/** After a long pause (e.g. a hidden tab) at most this much time is caught up in steps (ms). */
const MAX_CATCH_UP_MS = 250;

/** Per NPC that has friends (the Giant): the item they carry. Friends and the NPC walk through each other. */
const FRIEND_ITEMS = new Map(NPC_TYPES.flatMap((t) => (t.spares ? [[t.name, t.spares] as const] : [])));

/** A step to send to the server: its number and the keys held. */
export interface Step {
  seq: number;
  input: MoveInput;
}

/** Is any movement key held? */
function held(input: MoveInput): boolean {
  return input.up || input.down || input.left || input.right;
}

/** The ball does not move further than this before the next state of the server (units). Nothing changes: no state, so it can walk on for a while. */
const UNTIL_NEXT_STATE = 1500;

export class Predictor {
  private seq = 0;
  /** Steps the server has not run yet, oldest first. */
  private history: Step[] = [];
  private keys: MoveInput = { ...NO_INPUT };
  private ball: Mover | null = null;
  /** Where the ball was before its last step: it is drawn between there and `ball`. */
  private previous = { x: 0, y: 0 };
  /** Client time (ms) up to which steps have been made, and the time not yet in a whole step. */
  private at = 0;
  private rest = 0;
  private speedFactor = 1;
  private obstacles: Circle[] = [];
  /** Altars and blocking work objects. */
  private fixedObstacles: readonly Circle[];
  private map: GameMap;
  /** In the arena of The Tide Hermit: the sea, and how far the clock of the server is ahead of that of the client (ms). */
  private sea: { tide: Tide; ahead: number } | null = null;
  private offset = { x: 0, y: 0 };
  private offsetAt = 0;
  /** The direction of the last movement keys that moved somewhere (radians), or null. */
  private lastFacing: number | null = null;
  /** The keys of the last step that was sent. */
  private lastSent: MoveInput = { ...NO_INPUT };

  constructor(map: GameMap = FRELYORD_MAP) {
    this.map = map;
    this.fixedObstacles = mapObstacles(map);
  }

  /**
   * Starts again on another map (after a teleport). The step numbers go on: the server ignores
   * numbers it has already had.
   */
  changeMap(map: GameMap): void {
    this.map = map;
    this.fixedObstacles = mapObstacles(map);
    this.ball = null;
    this.sea = null;
    this.history = [];
    this.obstacles = [];
    this.offset = { x: 0, y: 0 };
  }

  /**
   * The same map gets a wall, or loses it (the starting zone): the ball stays where it is. It must not wait for a new
   * state, as the server only sends one when something changed.
   */
  changeWall(map: GameMap): void {
    this.map = map;
  }

  /** The sea of The Tide Hermit, at this time of the server: nobody walks into it. */
  setSea(tide: Tide, serverTime: number, now: number): void {
    this.sea = { tide, ahead: serverTime - now };
  }

  /** One step, as the server does it. */
  private step(ball: Mover, input: MoveInput, now: number): void {
    stepPlayer(ball, input, this.obstacles, this.map, this.speedFactor);
    if (this.sea) keepAshore(ball, this.sea.tide, now + this.sea.ahead);
  }

  /** The movement keys held now. */
  setKeys(keys: MoveInput): void {
    this.keys = { ...keys };
    const dx = (keys.right ? 1 : 0) - (keys.left ? 1 : 0);
    const dy = (keys.down ? 1 : 0) - (keys.up ? 1 : 0);
    if (dx !== 0 || dy !== 0) this.lastFacing = Math.atan2(dy, dx);
  }

  /** The direction the own character faces: of the movement keys pressed last (radians), or null. */
  facing(): number | null {
    return this.lastFacing;
  }

  /**
   * Makes the steps up to `now` with the keys held now, and returns them to send to the server.
   * Nothing before the first server state. A step that changes nothing (no keys held, as in the step
   * sent before, and the ball stands still) is not sent: standing still costs no traffic. Its number
   * is used up all the same, so the numbers keep following the time (the server skips gaps).
   */
  update(now: number): Step[] {
    if (!this.ball) return [];
    this.rest += Math.min(now - this.at, MAX_CATCH_UP_MS);
    this.at = now;
    const made: Step[] = [];
    while (this.rest >= MOVE_STEP_MS) {
      this.rest -= MOVE_STEP_MS;
      const step = { seq: ++this.seq, input: { ...this.keys } };
      this.previous = { x: this.ball.x, y: this.ball.y };
      const { x, y, vx, vy } = this.ball;
      this.step(this.ball, step.input, now);
      const still = x === this.ball.x && y === this.ball.y && vx === this.ball.vx && vy === this.ball.vy;
      if (still && !held(step.input) && !held(this.lastSent)) continue;
      this.lastSent = step.input;
      this.history.push(step);
      made.push(step);
    }
    if (this.history.length > MAX_HISTORY) this.history.splice(0, this.history.length - MAX_HISTORY);
    return made;
  }

  /**
   * A state from the server arrived at `now`: `me` is the own ball in it, `balls` all balls,
   * `equipment` what it wears.
   * The prediction starts again from the server's position and velocity.
   */
  serverState(me: BallState, balls: readonly BallState[], now: number, equipment: Equipment = {}): void {
    const shown = this.ball ? this.position(now) : null;
    this.speedFactor = me.speedFactor;
    const isFriend = (npc: BallState) => {
      const item = FRIEND_ITEMS.get(npc.name);
      return item !== undefined && wears(item, equipment);
    };
    this.obstacles = obstaclesNear(me, UNTIL_NEXT_STATE, this.fixedObstacles, balls.filter((b) => b.isNpc && blocksWay(b) && !isFriend(b)));
    // Steps the server has run are done: forget them.
    this.history = this.history.filter((s) => s.seq > me.inputSeq);
    // A new ball (joined, teleported) has had no step yet: its steps start from here.
    if (!this.ball) {
      this.seq = Math.max(this.seq, me.inputSeq);
      this.at = now;
      this.rest = 0;
    }

    const ball: Mover = { x: me.x, y: me.y, radius: me.radius, vx: me.vx, vy: me.vy };
    let previous = { x: ball.x, y: ball.y };
    for (const step of this.history) {
      previous = { x: ball.x, y: ball.y };
      this.step(ball, step.input, now);
    }
    this.ball = ball;
    this.previous = previous;

    if (shown) {
      const drawn = this.drawn();
      const dx = shown.x - drawn.x;
      const dy = shown.y - drawn.y;
      const far = Math.hypot(dx, dy) > SNAP_DISTANCE;
      this.offset = far ? { x: 0, y: 0 } : { x: dx, y: dy };
      this.offsetAt = now;
    }
  }

  /** Where to draw the own ball at `now`, or null before the first server state. */
  position(now: number): { x: number; y: number } | null {
    if (!this.ball) return null;
    const fade = Math.exp(-Math.max(0, now - this.offsetAt) / CORRECTION_MS);
    this.offset = { x: this.offset.x * fade, y: this.offset.y * fade };
    this.offsetAt = now;
    const drawn = this.drawn();
    return { x: drawn.x + this.offset.x, y: drawn.y + this.offset.y };
  }

  /** The ball between its last two steps, by the time since the last step (smooth at any frame rate). */
  private drawn(): { x: number; y: number } {
    const ball = this.ball!;
    const t = Math.min(1, this.rest / MOVE_STEP_MS);
    return { x: this.previous.x + (ball.x - this.previous.x) * t, y: this.previous.y + (ball.y - this.previous.y) * t };
  }
}
