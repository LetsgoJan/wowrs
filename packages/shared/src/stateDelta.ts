import type { BallState, ServerMessage } from "./protocol";
import type { BulletHit, BulletShot } from "./bullets";
import { workKey, type WorkKind, type WorkState } from "./jobs";

/**
 * State messages have only what changed since the previous one to the same player: a ball is sent whole
 * when it comes near, after that only its values that changed, and nothing while it stays the same.
 * The same for the work objects (bubbles, stumps, rocks): one is sent when it comes near or changes.
 * When nothing changed at all, no state message is sent. This works because messages arrive always,
 * and in order.
 */

type StateMessage = Extract<ServerMessage, { type: "state" }>;

/** The values of a ball that changed; null: it does not have this value any more. */
export type BallChange = { id: string } & { [K in Exclude<keyof BallState, "id">]?: BallState[K] | null };

/** A state message with everything near the player filled in. */
export type FullState = Omit<StateMessage, "balls" | "changed" | "gone" | "shots" | "hits" | "work"> & {
  balls: BallState[];
  shots: BulletShot[];
  hits: BulletHit[];
  work: WorkState;
};

/** Are two values of a ball the same? Some are lists or objects with a value per element. */
function same(a: unknown, b: unknown): boolean {
  return a === b || (typeof a === "object" && typeof b === "object" && JSON.stringify(a) === JSON.stringify(b));
}

/** What changed on a ball, or null when nothing did. */
export function ballChange(from: BallState, to: BallState): BallChange | null {
  const before = from as unknown as Record<string, unknown>;
  const after = to as unknown as Record<string, unknown>;
  const change: Record<string, unknown> = {};
  for (const key in after) if (!same(before[key], after[key])) change[key] = after[key] ?? null;
  for (const key in before) if (before[key] !== undefined && after[key] === undefined) change[key] = null;
  return Object.keys(change).length > 0 ? ({ ...change, id: to.id } as BallChange) : null;
}

/** The ball after a change, as a new object. */
export function changedBall(ball: BallState, change: BallChange): BallState {
  const next: Record<string, unknown> = { ...ball };
  for (const [key, value] of Object.entries(change)) {
    if (value === null) delete next[key];
    else next[key] = value;
  }
  return next as unknown as BallState;
}

/** The client's side of one connection: fills in what the state messages leave out. It has to get every one of them. */
export class StateReceiver {
  private balls = new Map<string, BallState>();
  private workObjects: { [K in WorkKind]: Map<string, WorkState[K][number]> } = { bubbles: new Map(), stumps: new Map(), rocks: new Map() };
  private work: WorkState = { bubbles: [], stumps: [], rocks: [] };

  receive({ balls, changed, gone, shots, hits, work, ...msg }: StateMessage): FullState {
    for (const id of gone ?? []) this.balls.delete(id);
    for (const ball of balls ?? []) this.balls.set(ball.id, ball);
    for (const change of changed ?? []) {
      const ball = this.balls.get(change.id);
      if (ball) this.balls.set(change.id, changedBall(ball, change));
    }
    if (work) {
      for (const key of work.gone ?? []) for (const objects of Object.values(this.workObjects)) objects.delete(key);
      for (const o of work.bubbles ?? []) this.workObjects.bubbles.set(workKey("bubbles", o), o);
      for (const o of work.stumps ?? []) this.workObjects.stumps.set(workKey("stumps", o), o);
      for (const o of work.rocks ?? []) this.workObjects.rocks.set(workKey("rocks", o), o);
      // A new object when something changed: the one before stays as it was.
      this.work = {
        bubbles: [...this.workObjects.bubbles.values()],
        stumps: [...this.workObjects.stumps.values()],
        rocks: [...this.workObjects.rocks.values()],
      };
    }
    // Players last, so they are drawn over the NPCs, whoever came near first.
    const all = [...this.balls.values()];
    return { ...msg, balls: [...all.filter((b) => b.isNpc), ...all.filter((b) => !b.isNpc)], shots: shots ?? [], hits: hits ?? [], work: this.work };
  }
}
