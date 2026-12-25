import { MAX_WRONG_PINS, PIN_ATTEMPT_WINDOW_MS } from "@prymoris/shared";

/**
 * Limits how often something is done from an IP address: at most `max` times within `windowMs`. By default that is
 * guessing PINs: MAX_WRONG_PINS checks within PIN_ATTEMPT_WINDOW_MS, not counting the ones that turned out right.
 */
export class PinAttempts {
  /** Per IP address: the times (ms) of its counted PIN checks, oldest first. */
  private times = new Map<string, number[]>();
  private lastSweep = 0;

  constructor(
    private max: number = MAX_WRONG_PINS,
    private windowMs: number = PIN_ATTEMPT_WINDOW_MS,
  ) {}

  /**
   * Starts a PIN check from `ip` at time `now`. Returns false when that address already has the
   * maximum within the window; otherwise counts the check and returns its time, to pass to
   * forget() if the PIN turns out right.
   */
  start(ip: string, now: number): number | false {
    this.sweep(now);
    const recent = this.recent(ip, now);
    if (recent.length >= this.max) {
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
    return (this.times.get(ip) ?? []).filter((t) => t >= now - this.windowMs);
  }

  /** Once per window, forgets addresses without recent checks, so memory does not keep growing. */
  private sweep(now: number): void {
    if (now - this.lastSweep < this.windowMs) return;
    this.lastSweep = now;
    for (const ip of [...this.times.keys()]) {
      const recent = this.recent(ip, now);
      if (recent.length === 0) this.times.delete(ip);
      else this.times.set(ip, recent);
    }
  }
}
