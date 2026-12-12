import {
  NO_INPUT,
  TICK_MS,
  WORLD_MAP,
  mapAltars,
  movePlayer,
  type BallState,
  type Circle,
  type GameMap,
  type MoveInput,
} from "@wowrs/shared";

/**
 * Client-side prediction of the own ball, so moving responds right away instead of after a
 * round trip to the server. The server stays in charge: every state it sends resets the
 * prediction to the server's position, after which the inputs the server has not fully applied
 * yet are replayed. A difference with what was shown is not jumped over but glides away.
 */

/** A difference with the server fades out with this time constant (ms). */
export const CORRECTION_MS = 100;
/** A larger difference (e.g. after a respawn) is not glided over but jumped. */
export const SNAP_DISTANCE = 60;
/** At most this many inputs are remembered (a server that stops answering cannot fill memory). */
const MAX_HISTORY = 200;

interface InputRecord {
  seq: number;
  input: MoveInput;
  /** When the input started and (once there is a newer one) ended, in client time (ms). */
  start: number;
  end?: number;
}

export class Predictor {
  private history: InputRecord[] = [];
  private seq = 0;
  private ball: { x: number; y: number; radius: number; input: MoveInput } | null = null;
  /** Client time (ms) up to which `ball` has been moved. */
  private at = 0;
  private speedFactor = 1;
  private obstacles: Circle[] = [];
  private altars: Circle[];
  private map: GameMap;
  private offset = { x: 0, y: 0 };
  private offsetAt = 0;
  /** The direction of the last movement keys that moved somewhere (radians), or null. */
  private lastFacing: number | null = null;

  constructor(map: GameMap = WORLD_MAP) {
    this.map = map;
    this.altars = mapAltars(map);
  }

  /**
   * The movement keys changed at `now`. Returns what to send with them: the sequence number, and
   * how long the previous input lasted (the server moves exactly that long with it).
   */
  input(keys: MoveInput, now: number): { seq: number; prevMs: number } {
    this.advance(now);
    const last = this.history.at(-1);
    if (last) last.end = now;
    const prevMs = last ? now - last.start : 0;
    const dx = (keys.right ? 1 : 0) - (keys.left ? 1 : 0);
    const dy = (keys.down ? 1 : 0) - (keys.up ? 1 : 0);
    if (dx !== 0 || dy !== 0) this.lastFacing = Math.atan2(dy, dx);
    this.seq++;
    this.history.push({ seq: this.seq, input: { ...keys }, start: now });
    if (this.history.length > MAX_HISTORY) this.history.shift();
    if (this.ball) this.ball.input = { ...keys };
    return { seq: this.seq, prevMs };
  }

  /** The direction the own character faces: of the movement keys pressed last (radians), or null. */
  facing(): number | null {
    return this.lastFacing;
  }

  /**
   * A state from the server arrived at `now`: `me` is the own ball in it, `balls` all balls.
   * The prediction starts again from the server's position.
   */
  serverState(me: BallState, balls: readonly BallState[], now: number): void {
    const shown = this.ball ? this.position(now) : null;
    this.speedFactor = me.speedFactor;
    this.obstacles = [...balls.filter((b) => b.isNpc), ...this.altars];
    // The server has not received a newer input yet and moved longer with this one than it lasted
    // here: it will move it again for exactly that long once the next input arrives (see
    // World.setInput). Until then its position is ahead of the real one: keep the prediction.
    const current = this.history.find((r) => r.seq === me.inputSeq);
    if (this.ball && current?.end !== undefined && me.inputMs > current.end - current.start) return;
    // Inputs before the one the server has now are fully applied: forget them.
    this.history = this.history.filter((r) => r.seq >= me.inputSeq);

    const ball = { x: me.x, y: me.y, radius: me.radius, input: { ...NO_INPUT } };
    for (const r of this.history) {
      let ms = (r.end ?? now) - r.start;
      // The server already moved this long with its current input.
      if (r.seq === me.inputSeq) ms -= me.inputMs;
      ball.input = { ...r.input };
      this.move(ball, ms);
    }
    this.ball = ball;
    this.at = now;

    if (shown) {
      const dx = shown.x - ball.x;
      const dy = shown.y - ball.y;
      const far = Math.hypot(dx, dy) > SNAP_DISTANCE;
      this.offset = far ? { x: 0, y: 0 } : { x: dx, y: dy };
      this.offsetAt = now;
    }
  }

  /** Where to draw the own ball at `now`, or null before the first server state. */
  position(now: number): { x: number; y: number } | null {
    if (!this.ball) return null;
    this.advance(now);
    const fade = Math.exp(-Math.max(0, now - this.offsetAt) / CORRECTION_MS);
    this.offset = { x: this.offset.x * fade, y: this.offset.y * fade };
    this.offsetAt = now;
    return { x: this.ball.x + this.offset.x, y: this.ball.y + this.offset.y };
  }

  /** Moves the predicted ball with its current input up to `now`. */
  private advance(now: number): void {
    if (!this.ball) return;
    this.move(this.ball, now - this.at);
    this.at = now;
  }

  /** Moves a ball with its input for `ms`, in steps of at most one tick (as the server does). */
  private move(ball: { x: number; y: number; radius: number; input: MoveInput }, ms: number): void {
    for (let left = ms; left > 0; left -= TICK_MS) {
      movePlayer(ball, Math.min(TICK_MS, left), this.obstacles, this.map, this.speedFactor);
    }
  }
}
