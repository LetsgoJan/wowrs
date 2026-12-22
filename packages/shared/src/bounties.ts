import { isBoss } from "./bosses";
import { levelForXp } from "./levels";
import { tileCenter } from "./map";
import { MAPS, type MapId } from "./maps";
import { NPC_TYPES, type NpcType } from "./npcs";
import { TOWN_NAME, placeNameAt } from "./zones";

/**
 * The Captain's bounties (see Bounties in docs/DESIGN.md): defeat BOUNTY_KILLS of one kind of NPC for coins. A player
 * has at most one at a time. The server decides everything.
 */

export const BOUNTY_KILLS = 10;
/** The reward in coins: this percentage of the health of all the NPCs together. */
export const BOUNTY_REWARD_PERCENT = 10;
/** The Captain picks a kind whose level is at most this far below or above the average level of the player. */
export const BOUNTY_LEVELS_BELOW = 15;
export const BOUNTY_LEVELS_ABOVE = 5;

export interface Bounty {
  /** The name of the kind of NPC. */
  npc: string;
  /** How many of them the player defeated: 0 to BOUNTY_KILLS. */
  kills: number;
}

/** A kind of NPC that a bounty can be about. */
export interface BountyKind {
  npc: string;
  /** The level of its element. */
  level: number;
  /** The coins for a whole bounty. */
  reward: number;
  /** The big map where to hunt it: the map of the town when it lives there, else Frelyord. */
  mapId: MapId;
  /** Where it lives, to say after "You find them": "in Eldergrove". */
  where: string;
}

/** "in Eldergrove", "on the Driftmoor Coast", "in the Rimefrost, in Frelyord", "around the town". */
function whereText(mapId: MapId, place: string | null): string {
  if (mapId === "town" && (place === null || place === TOWN_NAME)) return "around the town";
  if (place === null) return "in Frelyord";
  const the = place.startsWith("The ") || / Coast$/.test(place) ? "the " : "";
  const text = `${/ (Coast|Isles)$/.test(place) ? "on" : "in"} ${the}${place.replace(/^The /, "")}`;
  return mapId === "frelyord" ? `${text}, in Frelyord` : text;
}

function kindOf(type: NpcType): BountyKind | null {
  if (isBoss(type.name)) return null;
  const places = (mapId: MapId) =>
    MAPS[mapId].markers.filter((m) => m.type === type.spawnMarker).map((m) => placeNameAt(mapId, tileCenter(m.tileX), tileCenter(m.tileY)));
  const inTown = places("town");
  const inFrelyord = places("frelyord");
  // Of the Giant, the Baby Giant and the Hydra there is only one.
  if (inTown.length + inFrelyord.length < 2) return null;
  const mapId = inTown.length > 0 ? "town" : "frelyord";
  const found = mapId === "town" ? inTown : inFrelyord;
  // Around the town when it lives there, else where most of them live.
  const count = (place: string | null) => found.filter((p) => p === place).length;
  const place = mapId === "town" && found.includes(TOWN_NAME) ? TOWN_NAME : [...new Set(found)].sort((a, b) => count(b) - count(a))[0];
  return {
    npc: type.name,
    level: levelForXp(type.stats.elementXp[type.element]),
    reward: Math.round((BOUNTY_KILLS * type.stats.maxHealth * BOUNTY_REWARD_PERCENT) / 100),
    mapId,
    where: whereText(mapId, place),
  };
}

/** Every kind a bounty can be about: not the bosses, those of quests, and those there is only one of. */
export const BOUNTY_KINDS: readonly BountyKind[] = NPC_TYPES.flatMap((t) => kindOf(t) ?? []);

export function bountyKind(npc: string): BountyKind | undefined {
  return BOUNTY_KINDS.find((k) => k.npc === npc);
}

/**
 * Picks the kind of a new bounty for a player with this average level: a random one of its level (see
 * BOUNTY_LEVELS_BELOW), or the nearest when there is none. `frelyord`: it can go to Frelyord. `not`: a kind it does
 * not want. `random` is in [0, 1).
 */
export function pickBounty(averageLevel: number, frelyord: boolean, random: number, not?: string): BountyKind {
  const kinds = BOUNTY_KINDS.filter((k) => k.npc !== not && (frelyord || k.mapId === "town"));
  const fitting = kinds.filter((k) => k.level >= averageLevel - BOUNTY_LEVELS_BELOW && k.level <= averageLevel + BOUNTY_LEVELS_ABOVE);
  if (fitting.length > 0) return fitting[Math.min(fitting.length - 1, Math.floor(random * fitting.length))];
  return kinds.reduce((best, k) => (Math.abs(k.level - averageLevel) < Math.abs(best.level - averageLevel) ? k : best));
}

/** Reads a saved bounty; undefined when it is not right. */
export function parseBounty(raw: unknown): Bounty | undefined {
  if (typeof raw !== "object" || raw === null) return undefined;
  const { npc, kills } = raw as Record<string, unknown>;
  if (typeof npc !== "string" || !bountyKind(npc)) return undefined;
  if (typeof kills !== "number" || !Number.isInteger(kills) || kills < 0 || kills > BOUNTY_KILLS) return undefined;
  return { npc, kills };
}
