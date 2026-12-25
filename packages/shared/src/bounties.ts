import { levelForXp } from "./levels";
import { tileCenter } from "./map";
import { MAPS } from "./maps";
import { NPC_TYPES } from "./npcs";
import { placeNameAt } from "./zones";

/**
 * The Captain's bounties (see Bounties in docs/DESIGN.md): defeat BOUNTY_KILLS different NPCs of one kind of the
 * mountains, for coins and extra XP. A player has at most one at a time. The server decides everything.
 */

/** The kinds a bounty can be about. */
export const BOUNTY_NPCS: readonly string[] = ["Mountain Goat", "Harpy", "Snow Leopard", "Storm Spirit", "Mountain Troll", "Stone Golem"];

export const BOUNTY_KILLS = 10;
/** The reward in coins: this percentage of the health of all the NPCs together. */
export const BOUNTY_REWARD_PERCENT = 10;
/** The extra XP for every kill that counts: this percentage of the health of the NPC. */
export const BOUNTY_XP_PERCENT = 50;
/** The Captain picks a kind whose level is at most this far above the average level of the player. */
export const BOUNTY_LEVELS_ABOVE = 5;

export interface Bounty {
  /** The name of the kind of NPC. */
  npc: string;
  /** The spawns of those the player defeated, each once: 0 to BOUNTY_KILLS. */
  spawns: string[];
}

/** A kind of NPC that a bounty can be about. */
export interface BountyKind {
  npc: string;
  /** The level of its element. */
  level: number;
  /** The coins for a whole bounty. */
  reward: number;
  /** The extra XP for every kill that counts. */
  xp: number;
  /** Where it lives, to say after "You find them": "in Stonecrown and Frostpeak", first where most of them live. */
  where: string;
}

function kindOf(name: string): BountyKind {
  const type = NPC_TYPES.find((t) => t.name === name)!;
  const counts = new Map<string, number>();
  for (const m of MAPS.town.markers) {
    if (m.type !== type.spawnMarker) continue;
    const place = placeNameAt("town", tileCenter(m.tileX), tileCenter(m.tileY));
    if (place) counts.set(place, (counts.get(place) ?? 0) + 1);
  }
  const places = [...counts].sort((a, b) => b[1] - a[1]).map(([place]) => place);
  const { maxHealth, elementXp } = type.stats;
  return {
    npc: name,
    level: levelForXp(elementXp[type.element]),
    reward: Math.round((BOUNTY_KILLS * maxHealth * BOUNTY_REWARD_PERCENT) / 100),
    xp: Math.round((maxHealth * BOUNTY_XP_PERCENT) / 100),
    where: `in ${places.join(" and ")}`,
  };
}

export const BOUNTY_KINDS: readonly BountyKind[] = BOUNTY_NPCS.map(kindOf);

export function bountyKind(npc: string): BountyKind | undefined {
  return BOUNTY_KINDS.find((k) => k.npc === npc);
}

/**
 * Picks the kind of a new bounty for a player with this average level: a random one that is not too strong (see
 * BOUNTY_LEVELS_ABOVE), or the weakest when all are. `not`: a kind it does not want. `random` is in [0, 1).
 */
export function pickBounty(averageLevel: number, random: number, not?: string): BountyKind {
  const kinds = BOUNTY_KINDS.filter((k) => k.npc !== not);
  const fitting = kinds.filter((k) => k.level <= averageLevel + BOUNTY_LEVELS_ABOVE);
  if (fitting.length > 0) return fitting[Math.min(fitting.length - 1, Math.floor(random * fitting.length))];
  return kinds.reduce((weakest, k) => (k.level < weakest.level ? k : weakest));
}

/** Reads a saved bounty; undefined when it is not right. */
export function parseBounty(raw: unknown): Bounty | undefined {
  if (typeof raw !== "object" || raw === null) return undefined;
  const { npc, spawns } = raw as Record<string, unknown>;
  if (typeof npc !== "string" || !bountyKind(npc)) return undefined;
  if (!Array.isArray(spawns) || spawns.length > BOUNTY_KILLS || new Set(spawns).size !== spawns.length) return undefined;
  if (!spawns.every((s) => typeof s === "string" && s.length <= 40)) return undefined;
  return { npc, spawns: [...spawns] };
}
