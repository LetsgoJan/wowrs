/** The delay of the messages of the last while decides how far behind is shown (ms). */
const WINDOW_MS = 2000;
/** A message later than this after the fastest one is not waited for: the others would lag behind too far (ms). */
const MAX_JITTER_MS = 200;
/** Catching up or falling back goes by playing this much faster or slower, which is hardly visible. */
const MAX_SPEED_CHANGE = 0.15;
/** A larger difference (the sender stood still for a while) is jumped over (ms). */
const JUMP_MS = 250;

/**
 * Plays something smoothly that arrives unevenly. What arrives has its own even time (the `source`
 * time); this clock tells which source time to show at a moment, so far behind that also the late
 * messages of the last while are there already. With a good connection that is hardly behind, with
 * a bad one further.
 */
export class PlaybackClock {
  private extraDelay: number;
  private recent: { at: number; late: number }[] = [];
  /** How far the source time shown is behind the clock of the arrivals. */
  private lag: number | null = null;
  private lagAt = 0;

  /** `extraDelay` (ms): how much further behind, to cover the time between two messages. */
  constructor(extraDelay: number) {
    this.extraDelay = extraDelay;
  }

  /** What belongs to `source` arrived at `at`. */
  receive(source: number, at: number): void {
    this.recent.push({ at, late: at - source });
    while (this.recent[0].at < at - WINDOW_MS) this.recent.shift();
  }

  /** The source time to show at `at`, or null when nothing arrived yet. */
  time(at: number): number | null {
    if (this.recent.length === 0) return null;
    const late = this.recent.map((r) => r.late);
    const target = Math.min(Math.max(...late), Math.min(...late) + MAX_JITTER_MS) + this.extraDelay;
    if (this.lag === null || Math.abs(target - this.lag) > JUMP_MS) {
      this.lag = target;
    } else {
      const most = Math.max(0, at - this.lagAt) * MAX_SPEED_CHANGE;
      this.lag += Math.max(-most, Math.min(most, target - this.lag));
    }
    this.lagAt = at;
    return at - this.lag;
  }
}
