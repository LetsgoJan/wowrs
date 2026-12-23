import { xpForLevel } from "./levels";
import { ELEMENTS } from "./elements";
import { COMBAT_STYLES } from "./combatStyles";
import { tileCenter } from "./map";

/**
 * The matches in the arena (see Arena in docs/DESIGN.md): the settings on the board in the barracks, the levels
 * everybody fights with, the arena rating with its leagues, and the match history.
 */

/** Free for all: everybody can walk in. A duel and a ranked match are for two players. */
export const ARENA_MODES = ["freeForAll", "duel", "ranked"] as const;
export type ArenaMode = (typeof ARENA_MODES)[number];
export const ARENA_LEVELS = ["own", "balanced"] as const;
export type ArenaLevels = (typeof ARENA_LEVELS)[number];

export interface ArenaSettings {
  mode: ArenaMode;
  /** Everybody its own levels, or all the same. Always balanced in a ranked match. */
  levels: ArenaLevels;
  /** What each player of a duel puts in (coins); 0 in the other modes. */
  stake: number;
}

export const DEFAULT_ARENA_SETTINGS: ArenaSettings = { mode: "freeForAll", levels: "own", stake: 0 };
export const ARENA_MAX_STAKE = 1_000_000;

/** With balanced levels all 21 levels of every player count as this one. */
export const BALANCED_LEVEL = 50;
export const BALANCED_TOTAL_LEVEL = BALANCED_LEVEL * ELEMENTS.length * COMBAT_STYLES.length;
/** The XP of that level, to show. */
export const BALANCED_XP = xpForLevel(BALANCED_LEVEL);

/** Both players stand still for this long before a duel or ranked match starts. */
export const ARENA_COUNTDOWN_MS = 5000;
/** The two players of a match start this far from the middle of the arena (units), on opposite sides. */
export const ARENA_START_DISTANCE = 120;
/** After a change of the settings the door stays closed this long, so nobody walks into a stake it did not see. */
export const ARENA_CHANGED_MS = 2000;

/** The board with the settings, on the north wall of the barracks next to the back door. */
export const ARENA_BOARD_PLACE = { x: tileCenter(10), y: tileCenter(1), radius: 10 };
export const ARENA_BOARD_LABEL = "Arena settings";
export const ARENA_BOARD_HINT = "Press {action} to open the arena settings";
/** The window of the board works this close to it (center to center). */
export const ARENA_BOARD_RANGE = 60;

export const ARENA_NOTICES = {
  full: "The arena is full: two players are fighting.",
  notEmpty: "The settings can only change while the arena is empty.",
  justChanged: "The arena settings just changed. Look at them first.",
  guest: "Guests cannot play ranked. Save your progress first.",
  fighting: "You cannot leave the arena before the fight is over.",
  tooPoor: "You do not have enough coins for the stake.",
  waiting: "Waiting for an opponent.",
} as const;

/** Reads settings of a client: null when they are not right. What does not belong to the mode is put right. */
export function parseArenaSettings(raw: unknown): ArenaSettings | null {
  if (typeof raw !== "object" || raw === null) return null;
  const { mode, levels, stake } = raw as Record<string, unknown>;
  if (!(ARENA_MODES as readonly unknown[]).includes(mode) || !(ARENA_LEVELS as readonly unknown[]).includes(levels)) return null;
  if (!Number.isInteger(stake) || (stake as number) < 0 || (stake as number) > ARENA_MAX_STAKE) return null;
  return {
    mode: mode as ArenaMode,
    levels: mode === "ranked" ? "balanced" : (levels as ArenaLevels),
    stake: mode === "duel" ? (stake as number) : 0,
  };
}

/** What E at the door to the arena does now. */
export function arenaDoorHint({ mode, levels, stake }: ArenaSettings): string {
  if (mode === "ranked") return "Press {action} to enter a ranked match";
  const how = [...(stake > 0 ? [`stake ${stake.toLocaleString("en-US")} coins`] : []), ...(levels === "balanced" ? ["balanced levels"] : [])];
  return `Press {action} to enter ${mode === "duel" ? "a duel" : "the arena"}${how.length > 0 ? ` (${how.join(", ")})` : ""}`;
}

// ---- The arena rating ----

/** How a character did in ranked matches. */
export interface ArenaRecord {
  rating: number;
  wins: number;
  losses: number;
  draws: number;
}

export const START_RATING = 1000;
/** The first matches decide where a player belongs: they count for more, and until then it has no league. */
export const PLACEMENT_MATCHES = 5;
/** The most a match can change the rating: during the placement matches, and after them. */
export const PLACEMENT_K = 60;
export const RATING_K = 32;

export const newArenaRecord = (): ArenaRecord => ({ rating: START_RATING, wins: 0, losses: 0, draws: 0 });
export const rankedMatches = (r: ArenaRecord): number => r.wins + r.losses + r.draws;
export const isPlaced = (r: ArenaRecord): boolean => rankedMatches(r) >= PLACEMENT_MATCHES;

/** The leagues, from the lowest rating of each. */
export const LEAGUES = [
  { name: "Bronze", from: 0, color: "#c98a4b" },
  { name: "Silver", from: 900, color: "#c4cad0" },
  { name: "Gold", from: 1050, color: "#f0cf7a" },
  { name: "Platinum", from: 1200, color: "#7fd6c8" },
  { name: "Diamond", from: 1400, color: "#8ab8ff" },
  { name: "Master", from: 1600, color: "#d99bff" },
] as const;
export type League = (typeof LEAGUES)[number];

/** The league of a player; null during its placement matches. */
export function leagueOf(record: ArenaRecord): League | null {
  return isPlaced(record) ? LEAGUES.filter((l) => record.rating >= l.from).at(-1)! : null;
}

/** The score a rating is expected to get against another one, from 0 (always loses) to 1 (always wins): Elo, as in chess. */
export function expectedScore(own: number, other: number): number {
  return 1 / (1 + 10 ** ((other - own) / 400));
}

/** The record after a ranked match against somebody with rating `other`: `score` 1 won, 0 lost, 0.5 a draw. */
export function afterMatch(record: ArenaRecord, other: number, score: 0 | 0.5 | 1): ArenaRecord {
  const k = isPlaced(record) ? RATING_K : PLACEMENT_K;
  const change = Math.round(k * (score - expectedScore(record.rating, other)));
  // Winning always gives something, losing always costs something.
  const least = score === 1 ? Math.max(1, change) : score === 0 ? Math.min(-1, change) : change;
  return {
    rating: Math.max(0, record.rating + least),
    wins: record.wins + (score === 1 ? 1 : 0),
    losses: record.losses + (score === 0 ? 1 : 0),
    draws: record.draws + (score === 0.5 ? 1 : 0),
  };
}

/** Reads a saved record; undefined when there is none or it is not right. */
export function parseArenaRecord(raw: unknown): ArenaRecord | undefined {
  if (typeof raw !== "object" || raw === null) return undefined;
  const { rating, wins, losses, draws } = raw as Record<string, unknown>;
  const numbers = [rating, wins, losses, draws];
  if (!numbers.every((n) => Number.isSafeInteger(n) && (n as number) >= 0)) return undefined;
  return { rating, wins, losses, draws } as ArenaRecord;
}

// ---- The match history ----

export interface ArenaFighter {
  name: string;
  /** Only in a ranked match: the rating after it, and how much it changed. */
  rating?: number;
  change?: number;
}

/** A duel or ranked match that was fought to the end. */
export interface ArenaMatch {
  mode: Exclude<ArenaMode, "freeForAll">;
  levels: ArenaLevels;
  stake: number;
  fighters: [ArenaFighter, ArenaFighter];
  /** Which of the two won; null: a draw. */
  winner: 0 | 1 | null;
  /** How long the fight took, without the countdown (ms). */
  durationMs: number;
  /** When it ended (ms since 1970). */
  endedAt: number;
}

export const ARENA_HISTORY_PAGE_SIZE = 10;

/** Everything the window of the board shows. */
export interface ArenaInfo {
  settings: ArenaSettings;
  /** The names of the players in the arena: the settings can only change while there are none. */
  inside: string[];
  /** The own ranked matches (null: a guest, that cannot play them). */
  record: ArenaRecord | null;
  /** The match history, the newest first. */
  page: number;
  pages: number;
  matches: ArenaMatch[];
}
