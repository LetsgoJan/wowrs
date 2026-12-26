import { ARMOUR_ITEMS } from "./armour";
import { TALISMAN_DROPS } from "./bosses";
import { BOUNTY_DIFFICULTIES } from "./bounties";
import { TILE_SIZE } from "./constants";
import { GROVE } from "./eldergroveBoss";
import { ITEM_TYPES, type ItemType } from "./inventory";
import type { MapId } from "./maps";
import { RANKINGS } from "./rankings";
import { zoneAt } from "./zones";

/**
 * What is kept of a character only for the progression board (see Progression in docs/DESIGN.md), by id: where it has
 * been, what it has had, its best places on the leaderboard and how it did in a free for all. All whole numbers above 0.
 */
export type Feats = Partial<Record<string, number>>;

/** Players it defeated in a free for all, the most in a row without dying there, and how many in a row now. */
export const FFA_WINS = "ffa:wins";
export const FFA_STREAK = "ffa:streak";
export const FFA_STREAK_NOW = "ffa:streakNow";
/** It defeated a developer in a free for all (duels and ranked matches are in the match history). */
export const BEAT_DEV = "beatDev";
export const placeFeat = (place: string): string => `place:${place}`;
export const itemFeat = (item: ItemType): string => `item:${item}`;
/** The kinds of the mountains that the board has a goal for: a bounty of each. */
export const BOARD_BOUNTIES: readonly string[] = ["Mountain Goat", "Harpy", "Snow Leopard", "Storm Spirit", "Mountain Troll", "Stone Golem"];
/** It finished a bounty of this difficulty, or on this kind of BOARD_BOUNTIES. */
export const bountyFeat = (bounty: string): string => `bounty:${bounty}`;
/** Its best place ever in a ranking, only from RANK_KEPT up. */
export const rankFeat = (ranking: string): string => `rank:${ranking}`;
export const RANK_KEPT = 100;

/** The items that the board is about: the elemental armour, the talismans and the Giant's Ring. */
export const COLLECTED_ITEMS: readonly ItemType[] = ITEM_TYPES.filter((i) => ARMOUR_ITEMS.some((a) => a === i) || i in TALISMAN_DROPS || i === "giantsRing");

/** The lands around the town, each a zone. */
export const BOARD_LANDS = [
  "Driftmoor Coast", "Rocky Shore", "Eldergrove", "Delta Marsh", "The Great Plain", "Stonecrown", "Frostpeak", "Fire Lands", "Lava Lands",
] as const;
export type BoardLand = (typeof BOARD_LANDS)[number];

export interface BoardPlace {
  name: string;
  land: BoardLand;
  /** A circle on the map of the town (tiles): who is in it has been there. */
  x: number;
  y: number;
  radius: number;
  /** The board does not tell of it before the player has been there. */
  secret?: true;
}

/** The places in the lands that count for the board. */
export const BOARD_PLACES: readonly BoardPlace[] = [
  { name: "Fishing Village", land: "Driftmoor Coast", x: 1830, y: 970, radius: 45 },
  { name: "The Cape", land: "Rocky Shore", x: 1696, y: 1168, radius: 42 },
  { name: "Pirate Outpost", land: "Driftmoor Coast", x: 1848, y: 1190, radius: 45, secret: true },
  { name: "Forest Lake", land: "Eldergrove", x: 1285, y: 592, radius: 50 },
  { name: "Lumber Camp", land: "Eldergrove", x: 560, y: 900, radius: 32 },
  { name: "The Ruin", land: "Stonecrown", x: 1041, y: 661, radius: 28 },
  { name: "The Ancient Tree", land: "Eldergrove", x: GROVE.x / TILE_SIZE, y: GROVE.y / TILE_SIZE, radius: 48 },
  { name: "Mountain Lake", land: "Stonecrown", x: 1380, y: 237, radius: 52 },
  { name: "Abandoned Mine", land: "Stonecrown", x: 1058, y: 309, radius: 42 },
  { name: "The Glacier", land: "Frostpeak", x: 1125, y: 112, radius: 62 },
  { name: "The Fortress", land: "Frostpeak", x: 1520, y: 163, radius: 32 },
  { name: "Dragon's Nest", land: "Fire Lands", x: 360, y: 486, radius: 38, secret: true },
];

/** The names of the land and the places of the board where this is (units). */
export function boardPlacesAt(mapId: MapId, x: number, y: number): string[] {
  if (mapId !== "town") return [];
  const land = zoneAt(mapId, x, y)?.name;
  const near = BOARD_PLACES.filter((p) => Math.hypot(x / TILE_SIZE - p.x, y / TILE_SIZE - p.y) <= p.radius);
  return [...BOARD_LANDS.filter((l) => l === land), ...near.map((p) => p.name)];
}

/** What the board keeps secret until it is found. */
export const SECRET_FEATS: readonly string[] = [...BOARD_PLACES.filter((p) => p.secret).map((p) => placeFeat(p.name)), itemFeat("giantsRing")];

const FEAT_IDS: ReadonlySet<string> = new Set([
  FFA_WINS,
  FFA_STREAK,
  FFA_STREAK_NOW,
  BEAT_DEV,
  ...[...BOARD_LANDS, ...BOARD_PLACES.map((p) => p.name)].map(placeFeat),
  ...COLLECTED_ITEMS.map(itemFeat),
  ...[...BOUNTY_DIFFICULTIES, ...BOARD_BOUNTIES].map(bountyFeat),
  ...RANKINGS.map((r) => rankFeat(r.id)),
]);

/** Reads saved feats: only whole numbers above 0, of feats that exist. */
export function parseFeats(raw: unknown): Feats {
  if (typeof raw !== "object" || raw === null || Array.isArray(raw)) return {};
  // The Swamp in Eldergrove is gone since the big map: who had found it, has found the Delta Marsh.
  const { [placeFeat("The Swamp")]: swamp, ...others } = raw as Record<string, unknown>;
  const now = swamp ? { [placeFeat("Delta Marsh")]: swamp, ...others } : others;
  return Object.fromEntries(Object.entries(now).filter(([id, n]) => FEAT_IDS.has(id) && Number.isSafeInteger(n) && (n as number) > 0)) as Feats;
}

/** What the match history tells of a character for the board. */
export interface MatchFeats {
  /** Duels it fought and won, and the highest stake it won one for. */
  duels: number;
  duelWins: number;
  stake: number;
  /** The most duels and ranked matches it won in a row. */
  streak: number;
  /** Ranked matches it won against somebody with a higher rating. */
  underdog: number;
  /** Duels and ranked matches it won against a developer. */
  beatDev: number;
  /** The highest rating it had after its placement matches (0: none). */
  bestRating: number;
}

export const NO_MATCHES: MatchFeats = { duels: 0, duelWins: 0, stake: 0, streak: 0, underdog: 0, beatDev: 0, bestRating: 0 };
