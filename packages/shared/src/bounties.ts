import { isBoss } from "./bosses";
import { tileCenter } from "./map";
import { MAPS } from "./maps";
import { NPC_TYPES } from "./npcs";
import { TALISMAN_ITEMS } from "./shop";
import { placeNameAt } from "./zones";

/**
 * The Captain's bounties (see Bounties in docs/DESIGN.md): defeat a number of NPCs of one kind, for coins and extra XP.
 * The player chooses how hard. A player has at most one at a time. The server decides everything.
 */

/** From easy to hard. */
export const BOUNTY_DIFFICULTIES = ["easy", "normal", "hard"] as const;
export type BountyDifficulty = (typeof BOUNTY_DIFFICULTIES)[number];

/** The levels of the NPCs of each difficulty (they overlap), and the reward: coins, a percentage of the health of all the NPCs together, and the chance of a talisman. */
export const BOUNTY_RULES: Record<BountyDifficulty, { min: number; max: number; rewardPercent: number; talismanChance: number }> = {
  easy: { min: 1, max: 38, rewardPercent: 10, talismanChance: 1 / 100 },
  normal: { min: 30, max: 61, rewardPercent: 10, talismanChance: 1 / 25 },
  hard: { min: 52, max: 93, rewardPercent: 20, talismanChance: 1 / 5 },
};

/** How many different NPCs of a common kind, and how many of a rare kind (the same one may count again). */
export const BOUNTY_KILLS = 10;
export const BOUNTY_RARE_KILLS = 5;
/** A kind with fewer NPCs than this in the whole world is rare: only hard bounties are about those. */
export const BOUNTY_COMMON = 15;
/** The extra XP for every kill that counts: this percentage of the health of the NPC. */
export const BOUNTY_XP_PERCENT = 50;
/** The Captain picks a kind whose level is at most this far above the average level of the player. */
export const BOUNTY_LEVELS_ABOVE = 5;
/** From this average level on, a player gets no baby NPCs any more. */
export const BOUNTY_NO_BABIES = 20;

export interface Bounty {
  /** The name of the kind of NPC. */
  npc: string;
  difficulty: BountyDifficulty;
  /** The spawns of those the player defeated, one for every kill that counts. Of a common kind each spawn is in it once. */
  spawns: string[];
}

/** A kind of NPC that a bounty can be about. */
export interface BountyKind {
  npc: string;
  /** Its level. */
  level: number;
  maxHealth: number;
  /** Only a few of them live in the world: the same one may count again. */
  rare: boolean;
  /** How many a bounty asks for. */
  kills: number;
  /** Are there enough of them outside Frelyord, for a player that cannot go there? */
  outsideFrelyord: boolean;
  difficulties: readonly BountyDifficulty[];
  /** The extra XP for every kill that counts. */
  xp: number;
  /** Where it lives, to say after "You find them": "in Stonecrown and Frostpeak", the one or two places where most of them live. */
  where: string;
}

/** The names of the places on a map where this kind lives, first where most of them live, and how many live there in all. */
function homes(mapId: "town" | "frelyord", marker: string): { places: string[]; total: number } {
  const counts = new Map<string, number>();
  let total = 0;
  for (const m of MAPS[mapId].markers) {
    if (m.type !== marker) continue;
    total++;
    const place = placeNameAt(mapId, tileCenter(m.tileX), tileCenter(m.tileY));
    if (place) counts.set(place, (counts.get(place) ?? 0) + 1);
  }
  return { places: [...counts].sort((a, b) => b[1] - a[1]).map(([place]) => place), total };
}

function kindOf(type: (typeof NPC_TYPES)[number]): BountyKind {
  const { maxHealth } = type.stats;
  const level = type.stats.level ?? 1;
  const town = homes("town", type.spawnMarker);
  const frelyord = homes("frelyord", type.spawnMarker);
  const rare = town.total + frelyord.total < BOUNTY_COMMON;
  const kills = rare ? BOUNTY_RARE_KILLS : BOUNTY_KILLS;
  const where = [
    ...(town.places.length > 0 ? [`in ${town.places.slice(0, 2).join(" and ")}`] : []),
    ...(frelyord.places.length > 0 ? [`in Frelyord in ${frelyord.places[0]}`] : []),
  ];
  return {
    npc: type.name,
    level,
    maxHealth,
    rare,
    kills,
    outsideFrelyord: town.total >= (rare ? 1 : kills),
    difficulties: BOUNTY_DIFFICULTIES.filter((d) => level >= BOUNTY_RULES[d].min && level <= BOUNTY_RULES[d].max && (d === "hard" || !rare)),
    xp: Math.round((maxHealth * BOUNTY_XP_PERCENT) / 100),
    where: where.join(", and "),
  };
}

/** All kinds that a bounty can be about: no bosses, and not the Giant, that nobody can defeat. */
export const BOUNTY_KINDS: readonly BountyKind[] = NPC_TYPES.filter((t) => !isBoss(t.name))
  .map(kindOf)
  .filter((k) => k.difficulties.length > 0);

const KINDS_BY_NAME = new Map(BOUNTY_KINDS.map((k) => [k.npc, k]));

export function bountyKind(npc: string): BountyKind | undefined {
  return KINDS_BY_NAME.get(npc);
}

/** The coins for a whole bounty. */
export function bountyReward(kind: BountyKind, difficulty: BountyDifficulty): number {
  return Math.round((kind.kills * kind.maxHealth * BOUNTY_RULES[difficulty].rewardPercent) / 100);
}

/** The talisman that comes with the coins of a bounty, each as likely as the others, or null: mostly there is none. Both numbers are random, in [0, 1). */
export function bountyTalisman(difficulty: BountyDifficulty, luck: number, which: number): (typeof TALISMAN_ITEMS)[number] | null {
  return luck < BOUNTY_RULES[difficulty].talismanChance ? TALISMAN_ITEMS[Math.floor(which * TALISMAN_ITEMS.length)] : null;
}

/** The difficulties that a bounty can be swapped for: only easier ones, the hardest of them first. */
export function easierBounties(difficulty: BountyDifficulty): BountyDifficulty[] {
  return BOUNTY_DIFFICULTIES.slice(0, BOUNTY_DIFFICULTIES.indexOf(difficulty)).reverse();
}

/** What the Captain looks at to pick a kind. */
export interface BountyHunter {
  /** The average level of the player over the elements, in its active combat style. */
  averageLevel: number;
  /** Can it teleport to Frelyord? */
  frelyord: boolean;
}

/**
 * Picks the kind of a new bounty of this difficulty: a random one that is not too strong for the player (see
 * BOUNTY_LEVELS_ABOVE), or the weakest when all are. `not`: the kinds it had just before. `random` is in [0, 1).
 */
export function pickBounty(difficulty: BountyDifficulty, { averageLevel, frelyord }: BountyHunter, random: number, not: readonly string[] = []): BountyKind {
  const kinds = BOUNTY_KINDS.filter(
    (k) => k.difficulties.includes(difficulty) && !not.includes(k.npc) && (frelyord || k.outsideFrelyord) && (averageLevel < BOUNTY_NO_BABIES || !k.npc.startsWith("Baby ")),
  );
  const weakest = Math.min(...kinds.map((k) => k.level));
  const fitting = kinds.filter((k) => k.level <= Math.max(weakest, averageLevel + BOUNTY_LEVELS_ABOVE));
  return fitting[Math.min(fitting.length - 1, Math.floor(random * fitting.length))];
}

/** Reads a saved bounty; undefined when it is not right. One from before the difficulties is a normal one. */
export function parseBounty(raw: unknown): Bounty | undefined {
  if (typeof raw !== "object" || raw === null) return undefined;
  const { npc, spawns, difficulty: saved = "normal" } = raw as Record<string, unknown>;
  const kind = typeof npc === "string" ? bountyKind(npc) : undefined;
  const difficulty = kind?.difficulties.find((d) => d === saved);
  if (!kind || !difficulty) return undefined;
  if (!Array.isArray(spawns) || spawns.length > kind.kills || (!kind.rare && new Set(spawns).size !== spawns.length)) return undefined;
  if (!spawns.every((s) => typeof s === "string" && s.length <= 40)) return undefined;
  return { npc: kind.npc, difficulty, spawns: [...spawns] };
}
