import { MAX_WRONG_PINS, PIN_ATTEMPT_WINDOW_MS } from "@wowrs/shared";

/**
 * Limits PIN guessing: at most MAX_WRONG_PINS PIN checks per IP address within
 * PIN_ATTEMPT_WINDOW_MS, not counting the ones that turned out right.
 */
export class PinAttempts {
  /** Per IP address: the times (ms) of its counted PIN checks, oldest first. */
  private times = new Map<string, number[]>();
  private lastSweep = 0;

  /**
   * Starts a PIN check from `ip` at time `now`. Returns false when that address already has the
   * maximum within the window; otherwise counts the check and returns its time, to pass to
   * forget() if the PIN turns out right.
   */
  start(ip: string, now: number): number | false {
    this.sweep(now);
    const recent = this.recent(ip, now);
    if (recent.length >= MAX_WRONG_PINS) {
      this.times.set(ip, recent);
      return false;
    }
    recent.push(now);
    this.times.set(ip, recent);
    return now;
  }

  /** The PIN check started at `time` was right: it does not count. */
  forget(ip: string, time: number): void {
    const times = this.times.get(ip);
    if (!times) return;
    const i = times.indexOf(time);
    if (i >= 0) times.splice(i, 1);
    if (times.length === 0) this.times.delete(ip);
  }

  /** Number of addresses with checks still kept (for tests). */
  get size(): number {
    return this.times.size;
  }

  private recent(ip: string, now: number): number[] {
    return (this.times.get(ip) ?? []).filter((t) => t >= now - PIN_ATTEMPT_WINDOW_MS);
  }

  /** Once per window, forgets addresses without recent checks, so memory does not keep growing. */
  private sweep(now: number): void {
    if (now - this.lastSweep < PIN_ATTEMPT_WINDOW_MS) return;
    this.lastSweep = now;
    for (const ip of [...this.times.keys()]) {
      const recent = this.recent(ip, now);
      if (recent.length === 0) this.times.delete(ip);
      else this.times.set(ip, recent);
    }
  }
}
