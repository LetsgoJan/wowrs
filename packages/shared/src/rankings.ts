import { BOSSES, isBoss } from "./bosses";
import { ELEMENTS, type Element } from "./elements";
import { ELDERGROVE_ANCIENT } from "./eldergroveBoss";
import { TIDE_WARDEN } from "./fortyPaces";
import { JOB_IDS, type JobId } from "./jobs";
import { NPC_TYPES } from "./npcs";

/**
 * The rankings of the leaderboard (see Leaderboard in docs/DESIGN.md). Some are counted while playing (the counters,
 * kept with the character), the others come from what the character has anyway (levels, XP, play time, quests).
 */

/** What is counted while playing, by id: "kills", "kill:Goblin", "job:fishing", "deaths", "coinsEarned". */
export type Counts = Partial<Record<string, number>>;

export const killCounter = (npcName: string): string => `kill:${npcName}`;
export const jobCounter = (job: JobId): string => `job:${job}`;
export const KILLS = "kills";
export const DEATHS = "deaths";
export const COINS_EARNED = "coinsEarned";
/** The bounties of the Captain it was paid for. */
export const BOUNTIES_DONE = "bounties";
/** Not counted, but the kills of all bosses together (so also those from before this ranking came). */
export const BOSS_KILLS = "bossKills";

export type RankingGroup = "Overall" | "Kills" | "Bosses" | "Jobs" | "Other";

export interface RankingInfo {
  id: string;
  group: RankingGroup;
  title: string;
  /** How its numbers are shown: a play time in hours and minutes, else a number. */
  time?: true;
}

export const TOTAL_LEVEL = "totalLevel";
export const PLAY_TIME = "playTime";
export const QUESTS_DONE = "quests";
/** The arena rating, of who has played its placement matches (see Arena in docs/DESIGN.md). */
export const ARENA_RATING = "arenaRating";
export const xpRanking = (element: Element): string => `xp:${element}`;

const JOB_TITLES: Record<JobId, string> = {
  fishing: "Fish caught",
  woodcutting: "Logs chopped",
  mining: "Ore mined",
  smelting: "Bars smelted",
  cooking: "Meat cooked",
  iceSawing: "Ice blocks sawn",
  brewing: "Ale brewed",
};

/** "Goblin" -> "Goblins", "Wolf" -> "Wolves", "Snow Fox" -> "Snow Foxes", "Harpy" -> "Harpies". */
export function plural(name: string): string {
  if (/f$/.test(name)) return name.slice(0, -1) + "ves";
  if (/[^aeiou]y$/.test(name)) return name.slice(0, -1) + "ies";
  if (/(x|ch|sh|s|o)$/.test(name)) return name + "es";
  return name + "s";
}

/** The kinds of NPCs that have a kill ranking, each once: those of NPC_TYPES in their order, then the bosses that are called: the Tide Warden and the Eldergrove Ancient. */
export const KILLABLE_NPCS: readonly string[] = [...new Set([...NPC_TYPES.map((t) => t.name), TIDE_WARDEN, ELDERGROVE_ANCIENT])];

/** All rankings, in the order of the list in the window. */
export const RANKINGS: readonly RankingInfo[] = [
  { id: TOTAL_LEVEL, group: "Overall", title: "Total level" },
  { id: PLAY_TIME, group: "Overall", title: "Play time", time: true },
  { id: ARENA_RATING, group: "Overall", title: "Arena rating" },
  ...ELEMENTS.map((e): RankingInfo => ({ id: xpRanking(e), group: "Overall", title: `${e.charAt(0).toUpperCase()}${e.slice(1)} XP` })),
  { id: KILLS, group: "Kills", title: "All kills" },
  ...KILLABLE_NPCS.filter((name) => !isBoss(name)).map((name): RankingInfo => ({ id: killCounter(name), group: "Kills", title: plural(name) })),
  { id: BOSS_KILLS, group: "Bosses", title: "All bosses" },
  ...BOSSES.map((name): RankingInfo => ({ id: killCounter(name), group: "Bosses", title: plural(name) })),
  ...JOB_IDS.map((job): RankingInfo => ({ id: jobCounter(job), group: "Jobs", title: JOB_TITLES[job] })),
  { id: DEATHS, group: "Other", title: "Deaths" },
  { id: QUESTS_DONE, group: "Other", title: "Quests done" },
  { id: BOUNTIES_DONE, group: "Other", title: "Bounties done" },
  { id: COINS_EARNED, group: "Other", title: "Coins earned" },
];

const RANKING_IDS = new Set(RANKINGS.map((r) => r.id));

export function isRankingId(value: unknown): value is string {
  return typeof value === "string" && RANKING_IDS.has(value);
}

export function rankingInfo(id: string): RankingInfo {
  return RANKINGS.find((r) => r.id === id) ?? RANKINGS[0];
}

/** Adds to a counter. */
export function count(counts: Counts, id: string, amount = 1): void {
  counts[id] = (counts[id] ?? 0) + amount;
}

/** Reads saved counters: only whole numbers above 0, of counters that exist. */
export function parseCounts(raw: unknown): Counts {
  if (typeof raw !== "object" || raw === null || Array.isArray(raw)) return {};
  const counters = new Set([KILLS, DEATHS, COINS_EARNED, BOUNTIES_DONE, ...KILLABLE_NPCS.map(killCounter), ...JOB_IDS.map(jobCounter)]);
  return Object.fromEntries(
    Object.entries(raw as Record<string, unknown>).filter(
      ([id, n]) => counters.has(id) && typeof n === "number" && Number.isInteger(n) && n > 0,
    ),
  ) as Counts;
}
