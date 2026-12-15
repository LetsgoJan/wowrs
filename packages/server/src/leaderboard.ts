import { LEADERBOARD_PAGE_SIZE, leaderboardPages, type LeaderboardRow, type ServerMessage } from "@wowrs/shared";

/** How long a ranking is used again before it is made anew (ms): opening the leaderboard is cheap, also when many do. */
export const LEADERBOARD_CACHE_MS = 2000;

/** The reply to a request for a page of the leaderboard; a page past the end is the last page. */
export function leaderboardReply(ranking: readonly LeaderboardRow[], page: number, ownName: string | undefined): ServerMessage {
  const pages = leaderboardPages(ranking.length);
  const shown = Math.min(Math.max(0, Math.floor(page)), pages - 1);
  return {
    type: "leaderboard",
    page: shown,
    pages,
    rows: ranking.slice(shown * LEADERBOARD_PAGE_SIZE, (shown + 1) * LEADERBOARD_PAGE_SIZE),
    own: ranking.find((r) => r.name === ownName) ?? null,
  };
}

/** Keeps a ranking for LEADERBOARD_CACHE_MS. */
export class LeaderboardCache {
  private ranking: LeaderboardRow[] | null = null;
  private madeAt = 0;

  constructor(
    private make: () => LeaderboardRow[],
    private now: () => number = Date.now,
  ) {}

  get(): LeaderboardRow[] {
    if (!this.ranking || this.now() - this.madeAt >= LEADERBOARD_CACHE_MS) {
      this.ranking = this.make();
      this.madeAt = this.now();
    }
    return this.ranking;
  }
}
