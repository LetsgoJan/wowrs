import { MAX_WRONG_PINS, PIN_ATTEMPT_WINDOW_MS } from "@wowrs/shared";

/**
 * Limits PIN guessing: at most MAX_WRONG_PINS PIN checks per name within
 * PIN_ATTEMPT_WINDOW_MS, not counting the ones that turned out right.
 */
export class PinAttempts {
  /** Per name: the times (ms) of its counted PIN checks, oldest first. */
  private times = new Map<string, number[]>();

  /**
   * Starts a PIN check for `name` at time `now`. Returns false when the name already has the
   * maximum within the window; otherwise counts the check and returns its time, to pass to
   * forget() if the PIN turns out right.
   */
  start(name: string, now: number): number | false {
    const recent = (this.times.get(name) ?? []).filter((t) => t >= now - PIN_ATTEMPT_WINDOW_MS);
    if (recent.length >= MAX_WRONG_PINS) {
      this.times.set(name, recent);
      return false;
    }
    recent.push(now);
    this.times.set(name, recent);
    return now;
  }

  /** The PIN check started at `time` was right: it does not count. */
  forget(name: string, time: number): void {
    const times = this.times.get(name);
    if (!times) return;
    const i = times.indexOf(time);
    if (i >= 0) times.splice(i, 1);
    if (times.length === 0) this.times.delete(name);
  }
}
