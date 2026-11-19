type Listener = (now: number) => void;

/**
 * Inspect mode: active while the inspect key is held.
 * - While active, extra information is shown (all levels, extra stats) and nothing fades.
 * - When it ends, listeners can clean up (e.g. dismiss popups).
 * New inspect features can hook in with onEnter / onExit.
 */
export class InspectMode {
  private held = false;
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
    for (const listener of this.exitListeners) listener(now);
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
  }
}
