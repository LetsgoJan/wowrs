import { INSPECT_QUIET_MS } from "@wowrs/shared";

type Listener = (now: number) => void;

/**
 * Inspect mode: active while the inspect key is held.
 * - While active, extra information is shown (all levels, extra stats) and nothing fades.
 * - When it ends, listeners can clean up (e.g. dismiss popups), and for
 *   INSPECT_QUIET_MS no new popups should appear ("quiet" period).
 * New inspect features can hook in with onEnter / onExit.
 */
export class InspectMode {
  private held = false;
  private quietUntil = -Infinity;
  private enterListeners: Listener[] = [];
  private exitListeners: Listener[] = [];

  get active(): boolean {
    return this.held;
  }

  press(now: number): void {
    if (this.held) return;
    this.held = true;
    for (const listener of this.enterListeners) listener(now);
  }

  release(now: number): void {
    if (!this.held) return;
    this.held = false;
    this.quietUntil = now + INSPECT_QUIET_MS;
    for (const listener of this.exitListeners) listener(now);
  }

  /** True during the period after leaving inspect mode in which popups are suppressed. */
  isQuiet(now: number): boolean {
    return !this.held && now < this.quietUntil;
  }

  onEnter(listener: Listener): void {
    this.enterListeners.push(listener);
  }

  onExit(listener: Listener): void {
    this.exitListeners.push(listener);
  }

  /** Back to the initial state (e.g. on the start screen). Listeners stay registered. */
  reset(): void {
    this.held = false;
    this.quietUntil = -Infinity;
  }
}
