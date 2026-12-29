import type { DamageDone } from "@prymoris/shared";

/** Damage over time (burning, poison, the floor) is told together once in this time (ms). */
const TOGETHER_MS = 1000;

interface Pending {
  amount: number;
  since: number;
  x: number;
  y: number;
  /** It took damage over time since the last tick. */
  fresh: boolean;
}

/**
 * The damage that clients show as "-12" on who takes it (see Interface in docs/DESIGN.md). A hit is told right away.
 * Damage over time comes in every tick: it is added up, and told every second, with the next hit, or when it stops.
 */
export class DamageLog {
  private done: DamageDone[] = [];
  private pending = new Map<string, Pending>();

  /** The ball lost this much health at server time `at`; `overTime`: all of it was damage over time, not a hit. */
  add(ball: { id: string; x: number; y: number }, lost: number, overTime: boolean, at: number): void {
    const { id, x, y } = ball;
    const amount = (this.pending.get(id)?.amount ?? 0) + lost;
    if (!overTime) {
      this.pending.delete(id);
      this.done.push({ id, x, y, amount, at });
    } else {
      this.pending.set(id, { amount, since: this.pending.get(id)?.since ?? at, x, y, fresh: true });
    }
  }

  /** A shield stopped a whole hit on this ball at server time `at`. */
  block({ id, x, y }: { id: string; x: number; y: number }, at: number): void {
    this.done.push({ id, x, y, amount: 0, at, blocked: true });
  }

  /** After the damage of a tick that ended at `at` and took `dtMs`; `alive` tells whether a ball is still there. */
  tick(at: number, dtMs: number, alive: (id: string) => boolean): void {
    for (const [id, p] of this.pending) {
      // The first tick of the damage already counts for its time.
      if (p.fresh && alive(id) && at - p.since + dtMs < TOGETHER_MS) {
        p.fresh = false;
        continue;
      }
      this.pending.delete(id);
      this.done.push({ id, x: p.x, y: p.y, amount: p.amount, at });
    }
  }

  /** What was told since the previous call. */
  take(): DamageDone[] {
    const done = this.done;
    this.done = [];
    return done;
  }
}
