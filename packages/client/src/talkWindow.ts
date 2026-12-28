import type { BallState } from "@prymoris/shared";

/**
 * A window that the server opens when the player talks to somebody: the Wizard's shop, the bank of the Banker, and the
 * General Store of the Shopkeeper; also the forge, at the anvil. E, Escape or walking away closes it.
 */
export class TalkWindow {
  private shown = false;
  private near: (me: BallState, balls: readonly BallState[]) => boolean;
  private onClick: () => void;

  /** `near`: is the player still with who it talks to? `onClick`: the window was opened or closed. */
  constructor(near: (me: BallState, balls: readonly BallState[]) => boolean, onClick: () => void) {
    this.near = near;
    this.onClick = onClick;
  }

  get open(): boolean {
    return this.shown;
  }

  show(): void {
    this.shown = true;
    this.onClick();
  }

  /** Closes it, if it was open: then true. */
  close(): boolean {
    if (!this.shown) return false;
    this.shown = false;
    this.onClick();
    return true;
  }

  /** Closes it when the player walked away. */
  update(me: BallState, balls: readonly BallState[]): void {
    if (this.shown && !this.near(me, balls)) this.close();
  }

  /** Closes it without a sound: the player died or left the game. */
  reset(): void {
    this.shown = false;
  }
}
