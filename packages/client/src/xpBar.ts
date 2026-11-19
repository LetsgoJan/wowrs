import {
  ELEMENTS,
  XP_BAR_FADE_DELAY_MS,
  XP_BAR_FADE_MS,
  levelProgress,
  type Element,
  type PerElement,
} from "@wowrs/shared";

/**
 * Tracks when each element of the own player last gained XP, and derives how
 * visible its XP bar is (1 = visible, 0 = gone). An element that never gained
 * XP has no visible bar.
 */
export class XpBarFader {
  private lastXp: PerElement | null = null;
  private lastGain = new Map<Element, number>();

  /** `recordGains` false: track XP but do not show bars for these gains (quiet period). */
  update(now: number, xp: PerElement, recordGains = true): void {
    if (this.lastXp && recordGains) {
      for (const e of ELEMENTS) {
        if (xp[e] > this.lastXp[e]) this.lastGain.set(e, now);
      }
    }
    this.lastXp = { ...xp };
  }

  alpha(element: Element, now: number): number {
    const since = this.lastGain.get(element);
    if (since === undefined) return 0;
    const fading = now - since - XP_BAR_FADE_DELAY_MS;
    if (fading <= 0) return 1;
    return Math.max(0, 1 - fading / XP_BAR_FADE_MS);
  }

  /** Hides all bars immediately. */
  dismiss(): void {
    this.lastGain.clear();
  }

  clear(): void {
    this.lastXp = null;
    this.lastGain.clear();
  }
}

/** Text inside the XP bar: XP within the level / XP the level takes, e.g. "37/91". */
export function xpBarText(xp: number): string {
  const p = levelProgress(xp);
  if (p.needed === 0) return "MAX";
  return `${Math.floor(p.current)}/${p.needed}`;
}
