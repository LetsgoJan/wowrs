import { BOSSES, isBoss } from "./bosses";
import { BOUNTY_DIFFICULTIES, type BountyDifficulty } from "./bounties";
import { ELEMENTS, type Element } from "./elements";
import { ELDERGROVE_ANCIENT } from "./eldergroveBoss";
import { TIDE_WARDEN } from "./fortyPaces";
import { JOB_IDS, type JobId } from "./jobs";
import { NPC_TYPES } from "./npcs";
import { SOLO_BOSSES, SOLO_BOSS_NAMES, type SoloBoss } from "./solo/arenas";

/**
 * The rankings of the leaderboard (see Leaderboard in docs/DESIGN.md). Some are counted while playing (the counters,
 * kept with the character), the others come from what the character has anyway (levels, XP, play time, quests).
 */

/** What is counted while playing, by id: "kills", "kill:Goblin", "job:fishing", "deaths", "coinsEarned", "bounties:easy". */
export type Counts = Partial<Record<string, number>>;

export const killCounter = (npcName: string): string => `kill:${npcName}`;
export const jobCounter = (job: JobId): string => `job:${job}`;
export const KILLS = "kills";
export const DEATHS = "deaths";
export const COINS_EARNED = "coinsEarned";
/** The bounties of the Captain it was paid for. */
export const BOUNTIES_DONE = "bounties";
/** Those of one difficulty, counted since the leaderboard has them: the ones from before are only in BOUNTIES_DONE. */
export const bountyCounter = (difficulty: BountyDifficulty): string => `${BOUNTIES_DONE}:${difficulty}`;
/** Not counted, but the kills of all bosses together (so also those from before this ranking came). */
export const BOSS_KILLS = "bossKills";

export type RankingGroup = "Overall" | "Kills" | "Bosses" | "Bounties" | "Jobs" | "Other";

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

/** How often each solo boss was beaten; it counts when the fight is won (see SoloFight). */
export const SOLO_BOSS_COUNTERS: readonly string[] = SOLO_BOSSES.map((boss) => killCounter(SOLO_BOSS_NAMES[boss]));
/** The counters of all bosses, for BOSS_KILLS. */
export const BOSS_COUNTERS: readonly string[] = [...BOSSES.map(killCounter), ...SOLO_BOSS_COUNTERS];

/** The titles of the solo bosses. Two are not named: the game does not tell what comes out of the Bone Pit, nor what is hidden in the ice cave. */
const SOLO_TITLES: Record<SoloBoss, string> = {
  hermit: SOLO_BOSS_NAMES.hermit,
  wire: SOLO_BOSS_NAMES.wire,
  bones: "The Bone Pit",
  hour: "A hidden boss",
};

/** All rankings that are shown, in the order of the list in the window. */
export const RANKINGS: readonly RankingInfo[] = [
  { id: TOTAL_LEVEL, group: "Overall", title: "Total level" },
  { id: PLAY_TIME, group: "Overall", title: "Play time", time: true },
  { id: ARENA_RATING, group: "Overall", title: "Arena rating" },
  ...ELEMENTS.map((e): RankingInfo => ({ id: xpRanking(e), group: "Overall", title: `${e.charAt(0).toUpperCase()}${e.slice(1)} XP` })),
  { id: KILLS, group: "Overall", title: "All kills" },
  { id: BOSS_KILLS, group: "Bosses", title: "All bosses" },
  ...BOSSES.map((name): RankingInfo => ({ id: killCounter(name), group: "Bosses", title: plural(name) })),
  ...SOLO_BOSSES.map((boss): RankingInfo => ({ id: killCounter(SOLO_BOSS_NAMES[boss]), group: "Bosses", title: SOLO_TITLES[boss] })),
  { id: BOUNTIES_DONE, group: "Bounties", title: "Total bounties" },
  ...BOUNTY_DIFFICULTIES.map((d): RankingInfo => ({ id: bountyCounter(d), group: "Bounties", title: `${d.charAt(0).toUpperCase()}${d.slice(1)} bounties` })),
  ...JOB_IDS.map((job): RankingInfo => ({ id: jobCounter(job), group: "Jobs", title: JOB_TITLES[job] })),
  { id: DEATHS, group: "Other", title: "Deaths" },
  { id: QUESTS_DONE, group: "Other", title: "Quests done" },
  { id: COINS_EARNED, group: "Other", title: "Coins earned" },
];

/**
 * The kills of every kind of NPC that is no boss. Not on the leaderboard now, but the kills and the best places are still
 * kept. To show them again: add these to RANKINGS, and their group to SCORE_GROUPS of the progression board.
 */
export const NPC_KILL_RANKINGS: readonly RankingInfo[] = KILLABLE_NPCS.filter((name) => !isBoss(name)).map((name) => ({ id: killCounter(name), group: "Kills", title: plural(name) }));

/** All rankings of which the best places are kept, also those that are not shown. */
export const KEPT_RANKINGS: readonly RankingInfo[] = [...RANKINGS, ...NPC_KILL_RANKINGS];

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
  const counters = new Set([KILLS, DEATHS, COINS_EARNED, BOUNTIES_DONE, ...BOUNTY_DIFFICULTIES.map(bountyCounter), ...KILLABLE_NPCS.map(killCounter), ...SOLO_BOSS_COUNTERS, ...JOB_IDS.map(jobCounter)]);
  return Object.fromEntries(
    Object.entries(raw as Record<string, unknown>).filter(
      ([id, n]) => counters.has(id) && typeof n === "number" && Number.isInteger(n) && n > 0,
    ),
  ) as Counts;
}
