/**
 * What a new player sees after its first talk with the Wizard in Driftmoor (see Start of the game in docs/DESIGN.md): the
 * screen gets black, "Choose your own adventure" shows, and then the progression board comes out of the black.
 */

export const ADVENTURE_TEXT = "Choose your own adventure";
/** Getting black, and from black to the board (ms). */
export const ADVENTURE_FADE_MS = 700;
/** How long it stays black, with the text (ms). */
export const ADVENTURE_BLACK_MS = 3600;
/** The text appears and is gone again within the black (ms). */
export const ADVENTURE_TEXT_FADE_MS = 700;

const between0And1 = (n: number) => Math.max(0, Math.min(1, n));

export class AdventureStart {
  private waiting = false;
  private startedAt: number | null = null;
  private opened = false;

  /** The Wizard gave the player its spells: it starts once their talk is over. */
  spellsUnlocked(): void {
    this.waiting = true;
  }

  /** The player is in no conversation (any more). */
  talkClosed(now: number): void {
    if (!this.waiting) return;
    this.clear();
    this.startedAt = now;
  }

  /** How black the screen is and how well the text shows (0 to 1), or null when there is nothing to see. */
  visible(now: number): { black: number; text: number } | null {
    if (this.startedAt === null) return null;
    const t = now - this.startedAt;
    const blackEnds = ADVENTURE_FADE_MS + ADVENTURE_BLACK_MS;
    if (t >= blackEnds + ADVENTURE_FADE_MS) return null;
    return {
      black: between0And1(Math.min(t, blackEnds + ADVENTURE_FADE_MS - t) / ADVENTURE_FADE_MS),
      text: between0And1(Math.min(t - ADVENTURE_FADE_MS, blackEnds - t) / ADVENTURE_TEXT_FADE_MS),
    };
  }

  /** True once: the text is gone and the screen still black, so the board can open behind it. */
  boardOpens(now: number): boolean {
    if (this.startedAt === null || this.opened || now - this.startedAt < ADVENTURE_FADE_MS + ADVENTURE_BLACK_MS) return false;
    this.opened = true;
    return true;
  }

  clear(): void {
    this.waiting = false;
    this.startedAt = null;
    this.opened = false;
  }
}
