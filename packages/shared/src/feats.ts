import { ARMOUR_ITEMS } from "./armour";
import { BOSS_ITEMS } from "./bossItems";
import { BOUNTY_DIFFICULTIES } from "./bounties";
import { TILE_SIZE } from "./constants";
import { CREW_JOBS, type CrewJobId } from "./crew/jobs";
import { GROVE } from "./eldergroveBoss";
import { ITEM_TYPES, type ItemType } from "./inventory";
import type { MapId } from "./maps";
import { KEPT_RANKINGS } from "./rankings";
import { TALISMANS } from "./shop";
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

/** The highest tempo (whole steps) that a crew it was in reached in a crew job; it is there from the first good work on. */
export const crewFeat = (job: CrewJobId): string => `crew:${job}`;

/** The items that the board is about: the elemental armour, the talismans, the boss items and the Giant's Ring. */
export const COLLECTED_ITEMS: readonly ItemType[] = ITEM_TYPES.filter((i) => ARMOUR_ITEMS.some((a) => a === i) || i in TALISMANS || BOSS_ITEMS.some((b) => b === i) || i === "giantsRing");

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
  /** The board does not tell its name before the player has been there. */
  secret?: true;
}

/**
 * The places in the lands: a land is explored when all of them were found. Every place of sceneryPlaces.ts that lies in a
 * land is one of them (see progression.test.ts), and each can be reached (see scenery.test.ts).
 */
export const BOARD_PLACES: readonly BoardPlace[] = [
  { name: "Fishing Village", land: "Driftmoor Coast", x: 1830, y: 970, radius: 45 },
  { name: "Starting Zone", land: "Driftmoor Coast", x: 1560, y: 880, radius: 40 },
  { name: "Lighthouse", land: "Driftmoor Coast", x: 1928, y: 455, radius: 28 },
  { name: "Windmill Farm", land: "Driftmoor Coast", x: 1800, y: 455, radius: 38 },
  { name: "Whale Bones", land: "Driftmoor Coast", x: 1855, y: 655, radius: 30 },
  { name: "Stone Circle", land: "Driftmoor Coast", x: 1720, y: 575, radius: 25 },
  { name: "Sunken Harbour", land: "Driftmoor Coast", x: 1785, y: 745, radius: 38 },
  { name: "Tide Pools", land: "Driftmoor Coast", x: 1893, y: 890, radius: 26 },
  { name: "Old Inn", land: "Driftmoor Coast", x: 1690, y: 840, radius: 30 },
  { name: "Gallows Tree", land: "Driftmoor Coast", x: 1665, y: 1000, radius: 25 },
  { name: "Pirate Outpost", land: "Driftmoor Coast", x: 1848, y: 1190, radius: 45, secret: true },
  { name: "The Cape", land: "Rocky Shore", x: 1696, y: 1150, radius: 48 },
  { name: "Smugglers' Cave", land: "Rocky Shore", x: 1712, y: 1185, radius: 22 },
  { name: "Old Watchtower", land: "Rocky Shore", x: 1530, y: 985, radius: 28 },
  { name: "Sirens' Rock", land: "Rocky Shore", x: 1340, y: 1165, radius: 34 },
  { name: "The Grey Gull", land: "Rocky Shore", x: 1578, y: 1068, radius: 34, secret: true },
  { name: "Forest Lake", land: "Eldergrove", x: 1285, y: 592, radius: 50 },
  { name: "Lumber Camp", land: "Eldergrove", x: 560, y: 900, radius: 32 },
  { name: "The Ancient Tree", land: "Eldergrove", x: GROVE.x / TILE_SIZE, y: GROVE.y / TILE_SIZE, radius: 48 },
  { name: "Witch's Hut", land: "Eldergrove", x: 750, y: 985, radius: 25 },
  { name: "Mushroom Hollow", land: "Eldergrove", x: 455, y: 655, radius: 26 },
  { name: "The Fallen Giant", land: "Eldergrove", x: 985, y: 835, radius: 32 },
  { name: "The Webwood", land: "Eldergrove", x: 700, y: 860, radius: 26 },
  { name: "The Moonwell", land: "Eldergrove", x: 905, y: 700, radius: 24 },
  { name: "Seat of the Guardian", land: "Eldergrove", x: 955, y: 960, radius: 26 },
  { name: "Forgotten Graves", land: "Eldergrove", x: 1262, y: 935, radius: 26 },
  { name: "Goblin Village", land: "Eldergrove", x: 1290, y: 770, radius: 32 },
  { name: "Boar Wallow", land: "Eldergrove", x: 420, y: 1010, radius: 25 },
  { name: "Scorched Grove", land: "Eldergrove", x: 775, y: 745, radius: 24 },
  { name: "The Treehouses", land: "Eldergrove", x: 1235, y: 1030, radius: 28 },
  { name: "Castaway Island", land: "Eldergrove", x: 500, y: 1165, radius: 25 },
  { name: "Broken Galleon", land: "Eldergrove", x: 455, y: 1062, radius: 30 },
  { name: "Overgrown Statues", land: "Eldergrove", x: 783, y: 920, radius: 12, secret: true },
  { name: "Stilt Village", land: "Delta Marsh", x: 985, y: 1085, radius: 32 },
  { name: "Sunken Temple", land: "Delta Marsh", x: 905, y: 1145, radius: 26 },
  { name: "Crocodile Bank", land: "Delta Marsh", x: 1165, y: 1120, radius: 26 },
  { name: "Kraken's Deep", land: "Delta Marsh", x: 1075, y: 1195, radius: 36 },
  { name: "The Firebreak", land: "The Great Plain", x: 86, y: 497, radius: 28 },
  { name: "Lone Oak", land: "The Great Plain", x: 75, y: 560, radius: 24 },
  { name: "Sleeping Stones", land: "The Great Plain", x: 205, y: 905, radius: 26 },
  { name: "Nomad Camp", land: "The Great Plain", x: 250, y: 800, radius: 32 },
  { name: "Net Mender", land: "The Great Plain", x: 100, y: 1018, radius: 28 },
  { name: "Treasure Island", land: "The Great Plain", x: 160, y: 1160, radius: 26 },
  { name: "Dragon Bones", land: "The Great Plain", x: 60, y: 255, radius: 30 },
  { name: "The Ruin", land: "Stonecrown", x: 1041, y: 661, radius: 28 },
  { name: "Mountain Lake", land: "Stonecrown", x: 1380, y: 237, radius: 52 },
  { name: "Abandoned Mine", land: "Stonecrown", x: 1058, y: 309, radius: 42 },
  { name: "The Pass Gate", land: "Stonecrown", x: 985, y: 515, radius: 36 },
  { name: "Hall of the Mountain King", land: "Stonecrown", x: 860, y: 447, radius: 28 },
  { name: "Thunder Peak", land: "Stonecrown", x: 850, y: 110, radius: 40 },
  { name: "The Black Pond", land: "Frostpeak", x: 1545, y: 108, radius: 22 },
  { name: "The Glacier", land: "Frostpeak", x: 1125, y: 112, radius: 62 },
  { name: "The Fortress", land: "Frostpeak", x: 1520, y: 163, radius: 32 },
  { name: "The City Gate", land: "Frostpeak", x: 970, y: 30, radius: 40 },
  { name: "Crystal Cave", land: "Frostpeak", x: 1225, y: 45, radius: 24 },
  { name: "Mammoth Graveyard", land: "Frostpeak", x: 1690, y: 55, radius: 32 },
  { name: "The Giant's Throne", land: "Frostpeak", x: 1895, y: 220, radius: 26 },
  { name: "Hot Spring", land: "Frostpeak", x: 1290, y: 232, radius: 26 },
  { name: "Archers' Lookout", land: "Frostpeak", x: 1545, y: 515, radius: 24 },
  { name: "Obsidian Spires", land: "Fire Lands", x: 165, y: 300, radius: 26 },
  { name: "Geyser Field", land: "Fire Lands", x: 245, y: 425, radius: 28 },
  { name: "Old Forge", land: "Fire Lands", x: 599, y: 355, radius: 26 },
  { name: "Phoenix' Nest", land: "Fire Lands", x: 715, y: 235, radius: 25 },
  { name: "Burnt Village", land: "Fire Lands", x: 690, y: 600, radius: 32 },
  { name: "Dragon's Nest", land: "Fire Lands", x: 360, y: 486, radius: 38, secret: true },
  { name: "Titans' Arena", land: "Lava Lands", x: 525, y: 232, radius: 32 },
  { name: "Sleeping Colossus", land: "Lava Lands", x: 365, y: 190, radius: 28 },
  { name: "Obsidian Altar", land: "Lava Lands", x: 425, y: 18, radius: 22, secret: true },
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
  ...KEPT_RANKINGS.map((r) => rankFeat(r.id)),
  ...CREW_JOBS.map(crewFeat),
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
