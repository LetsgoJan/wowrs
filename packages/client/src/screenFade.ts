import { SCREEN_FADE_MS } from "@prymoris/shared";

/** When the server does not move the player after all, the screen gets normal again after this long in black (ms). */
export const MAX_BLACK_MS = 3000;

/**
 * The black screen on the way into and out of a private battle (see Forty Paces in docs/DESIGN.md). It gets black
 * when the server says so, stays black until the player is in the other copy of the map, and gets normal again.
 */
export class ScreenFade {
  private startedAt: number | null = null;
  private arrivedAt: number | null = null;

  start(now: number): void {
    this.startedAt = now;
    this.arrivedAt = null;
  }

  /** The player is in the other copy of the map. */
  arrive(now: number): void {
    if (this.startedAt !== null && this.arrivedAt === null) this.arrivedAt = now;
  }

  /** How black the screen is: 0 (normal) to 1. */
  alpha(now: number): number {
    if (this.startedAt === null) return 0;
    const black = this.startedAt + SCREEN_FADE_MS;
    if (this.arrivedAt === null && now > black + MAX_BLACK_MS) this.arrivedAt = now;
    if (this.arrivedAt === null) return Math.min(1, (now - this.startedAt) / SCREEN_FADE_MS);
    const left = 1 - (now - this.arrivedAt) / SCREEN_FADE_MS;
    if (left <= 0) this.clear();
    return Math.max(0, left);
  }

  clear(): void {
    this.startedAt = null;
    this.arrivedAt = null;
  }
}
