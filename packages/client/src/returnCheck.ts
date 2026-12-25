/** The server answers right away; after this long without anything the connection is gone (ms). */
export const RETURN_WAIT_MS = 5000;

/**
 * A phone that was locked can come back with a connection that is gone, without the browser noticing. So when the player
 * comes back to the page it asks the server whether it is there, and something has to arrive soon.
 */
export class ReturnCheck {
  private timer: ReturnType<typeof setTimeout> | undefined;
  private ask: () => void;
  private onLost: () => void;

  constructor(ask: () => void, onLost: () => void) {
    this.ask = ask;
    this.onLost = onLost;
  }

  /** The player came back to the page, while in the game. */
  returned(): void {
    this.stop();
    this.ask();
    this.timer = setTimeout(() => this.onLost(), RETURN_WAIT_MS);
  }

  /** Something of the server arrived, or the player left the page or the game. */
  stop(): void {
    clearTimeout(this.timer);
  }
}
