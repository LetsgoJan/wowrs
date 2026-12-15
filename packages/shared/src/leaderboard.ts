import { ELEMENTS, type Element } from "./elements";
import type { PerElement } from "./stats";
import { elementLevels, totalLevel } from "./stats";

/**
 * The leaderboard (see Leaderboard in docs/DESIGN.md): every character, accounts and guests, ranked
 * by total level. The developers are not on it.
 */

export const LEADERBOARD_PAGE_SIZE = 25;

export interface LeaderboardRow {
  rank: number;
  name: string;
  totalLevel: number;
  /** The element with the highest level (the first in ELEMENTS when they are equal), and that level. */
  best: Element;
  bestLevel: number;
}

/** Ranks characters by total level; equal total levels by all XP together, then by name. Ranks are 1, 2, 3, ... */
export function rankCharacters(characters: readonly { name: string; elementXp: PerElement }[]): LeaderboardRow[] {
  return characters
    .map(({ name, elementXp }) => {
      const levels = elementLevels(elementXp);
      const best = ELEMENTS.reduce((a, e) => (levels[e] > levels[a] ? e : a));
      const xp = ELEMENTS.reduce((sum, e) => sum + elementXp[e], 0);
      return { name, totalLevel: totalLevel(levels), best, bestLevel: levels[best], xp };
    })
    .sort((a, b) => b.totalLevel - a.totalLevel || b.xp - a.xp || (a.name < b.name ? -1 : a.name > b.name ? 1 : 0))
    .map(({ xp: _xp, ...row }, i) => ({ rank: i + 1, ...row }));
}

/** The number of pages of a leaderboard with this many rows (at least 1). */
export function leaderboardPages(rows: number): number {
  return Math.max(1, Math.ceil(rows / LEADERBOARD_PAGE_SIZE));
}
