import {
  ARENA_RATING,
  BOSSES,
  BOSS_KILLS,
  ELEMENTS,
  LEADERBOARD_PAGE_SIZE,
  PLAY_TIME,
  QUESTS_DONE,
  TOTAL_LEVEL,
  leaderboardPages,
  rankBy,
  isPlaced,
  killCounter,
  rankCharacters,
  xpPerElement,
  type LeaderboardRow,
  type ServerMessage,
} from "@prymoris/shared";
import { STEP } from "./fortyPacesState";
import type { SavedProgress } from "./progress";

/** How long the rankings are used again before they are made anew (ms): opening the leaderboard is cheap, also when many do. */
export const LEADERBOARD_CACHE_MS = 2000;

/** A character as the rankings see it (see Leaderboard in docs/DESIGN.md). */
export interface RankedCharacter {
  name: string;
  progress: SavedProgress;
  playedMs: number;
  /** In the game now. */
  online?: boolean;
}

/** How many quests a character has finished. */
export function questsDone(progress: SavedProgress): number {
  return progress.quests?.fortyPaces?.step === STEP.done ? 1 : 0;
}

/** The number a character is ranked by in a ranking (not the total level). */
function valueOf(c: RankedCharacter, ranking: string): number {
  if (ranking === PLAY_TIME) return c.playedMs;
  if (ranking === ARENA_RATING) return c.progress.arena && isPlaced(c.progress.arena) ? c.progress.arena.rating : 0;
  if (ranking === QUESTS_DONE) return questsDone(c.progress);
  if (ranking === BOSS_KILLS) return BOSSES.reduce((sum, boss) => sum + (c.progress.counts?.[killCounter(boss)] ?? 0), 0);
  const element = ELEMENTS.find((e) => ranking === `xp:${e}`);
  if (element) return Math.floor(xpPerElement(c.progress.styleXp)[element]);
  return c.progress.counts?.[ranking] ?? 0;
}

/** One ranking of these characters; the rows of those in the game now say they are online. */
export function rank(characters: readonly RankedCharacter[], ranking: string): LeaderboardRow[] {
  const rows =
    ranking === TOTAL_LEVEL
      ? rankCharacters(characters.map((c) => ({ name: c.name, styleXp: c.progress.styleXp })))
      : rankBy(characters.map((c) => ({ name: c.name, value: valueOf(c, ranking) })));
  const online = new Set(characters.filter((c) => c.online).map((c) => c.name));
  return rows.map((row) => (online.has(row.name) ? { ...row, online: true } : row));
}

/** The reply to a request for a page of a ranking; a page past the end is the last page. */
export function leaderboardReply(ranking: string, rows: readonly LeaderboardRow[], page: number, ownName: string | undefined): ServerMessage {
  const pages = leaderboardPages(rows.length);
  const shown = Math.min(Math.max(0, Math.floor(page)), pages - 1);
  return {
    type: "leaderboard",
    ranking,
    page: shown,
    pages,
    rows: rows.slice(shown * LEADERBOARD_PAGE_SIZE, (shown + 1) * LEADERBOARD_PAGE_SIZE),
    own: rows.find((r) => r.name === ownName) ?? null,
  };
}

/** Keeps the characters, and the rankings made of them, for LEADERBOARD_CACHE_MS. */
export class LeaderboardCache {
  private characters: RankedCharacter[] | null = null;
  private rankings = new Map<string, LeaderboardRow[]>();
  private madeAt = 0;

  constructor(
    private make: () => RankedCharacter[],
    private now: () => number = Date.now,
  ) {}

  get(ranking: string): LeaderboardRow[] {
    if (!this.characters || this.now() - this.madeAt >= LEADERBOARD_CACHE_MS) {
      this.characters = this.make();
      this.rankings.clear();
      this.madeAt = this.now();
    }
    let rows = this.rankings.get(ranking);
    if (!rows) this.rankings.set(ranking, (rows = rank(this.characters, ranking)));
    return rows;
  }
}
