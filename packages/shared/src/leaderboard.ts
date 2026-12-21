import { ELEMENTS, type Element } from "./elements";
import { bestElementLevels, styleTotalLevel, xpPerElement, type StyleXp } from "./combatStyles";

/**
 * The leaderboard (see Leaderboard in docs/DESIGN.md): every character, accounts and guests, ranked
 * by total level. The developers are not on it.
 */

export const LEADERBOARD_PAGE_SIZE = 25;

export interface LeaderboardRow {
  rank: number;
  name: string;
  /** What it is ranked by: the total level, the kills, the play time (ms), ... */
  value: number;
  /** Only in the ranking by total level: the element with the highest level (the first in ELEMENTS when they are equal), and that level. */
  best?: Element;
  bestLevel?: number;
  /** True when the character is in the game now (left out when it is not). */
  online?: boolean;
}

/**
 * Ranks characters by total level (all 21 levels); equal total levels by all XP together, then by name. Ranks are
 * 1, 2, 3, ... The best element is the one with the highest element level (the best of its three combat styles).
 */
export function rankCharacters(characters: readonly { name: string; styleXp: StyleXp }[]): LeaderboardRow[] {
  return characters
    .map(({ name, styleXp }) => {
      const levels = bestElementLevels(styleXp);
      const best = ELEMENTS.reduce((a, e) => (levels[e] > levels[a] ? e : a));
      const perElement = xpPerElement(styleXp);
      const xp = ELEMENTS.reduce((sum, e) => sum + perElement[e], 0);
      return { name, value: styleTotalLevel(styleXp), best, bestLevel: levels[best], xp };
    })
    .sort((a, b) => b.value - a.value || b.xp - a.xp || (a.name < b.name ? -1 : a.name > b.name ? 1 : 0))
    .map(({ xp: _xp, ...row }, i) => ({ rank: i + 1, ...row }));
}

/** Ranks by a number, highest first; equal numbers by name. Who has 0 is not in it. */
export function rankBy(characters: readonly { name: string; value: number }[]): LeaderboardRow[] {
  return characters
    .filter((c) => c.value > 0)
    .sort((a, b) => b.value - a.value || (a.name < b.name ? -1 : a.name > b.name ? 1 : 0))
    .map(({ name, value }, i) => ({ rank: i + 1, name, value }));
}

/** The number of pages of a leaderboard with this many rows (at least 1). */
export function leaderboardPages(rows: number): number {
  return Math.max(1, Math.ceil(rows / LEADERBOARD_PAGE_SIZE));
}
