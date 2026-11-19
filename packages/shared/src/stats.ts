import { ELEMENTS, type Element } from "./elements";
import { levelForXp } from "./levels";

export type PerElement = Record<Element, number>;

/** The stats of a ball (player or NPC). Current health and active element live in the state. */
export interface Stats {
  maxHealth: number;
  /** Regeneration per second, as a percentage of max health. */
  regenPercent: number;
  armour: number;
  attack: number;
  /** Current XP per element. Element levels are derived from this. */
  elementXp: PerElement;
}

/** A value per element, the same for every element. */
export function perElement(value: number): PerElement {
  return Object.fromEntries(ELEMENTS.map((e) => [e, value])) as PerElement;
}

export const DEFAULT_REGEN_PERCENT = 5;

/** A player's max health is this plus PLAYER_HEALTH_PER_LEVEL per total level. */
export const PLAYER_BASE_HEALTH = 130;

export const PLAYER_HEALTH_PER_LEVEL = 10;

/** A player's attack is this plus the level of their active element. */
export const PLAYER_BASE_ATTACK = 9;

export function playerMaxHealth(totalLevel: number): number {
  return PLAYER_BASE_HEALTH + totalLevel * PLAYER_HEALTH_PER_LEVEL;
}

export function playerAttack(activeElementLevel: number): number {
  return PLAYER_BASE_ATTACK + activeElementLevel;
}

/** The stats of a player that do not follow from their levels. */
export type PlayerBaseStats = Omit<Stats, "maxHealth" | "attack">;

export const DEFAULT_PLAYER_STATS: Stats = {
  maxHealth: playerMaxHealth(7), // every element at level 1: total level 7
  regenPercent: DEFAULT_REGEN_PERCENT,
  armour: 0,
  attack: playerAttack(1),
  elementXp: perElement(0), // every element at level 1
};

/** Element level per element, derived from the XP. */
export function elementLevels(elementXp: PerElement): PerElement {
  return Object.fromEntries(ELEMENTS.map((e) => [e, levelForXp(elementXp[e])])) as PerElement;
}

/** Total level = sum of all element levels. */
export function totalLevel(levels: PerElement): number {
  return ELEMENTS.reduce((sum, e) => sum + levels[e], 0);
}

/** Health gained per second while regenerating. */
export function regenPerSecond(stats: Pick<Stats, "maxHealth" | "regenPercent">): number {
  return (stats.maxHealth * stats.regenPercent) / 100;
}

/** Deep copy, so balls never share stats objects. */
export function cloneStats(stats: Stats): Stats {
  return { ...stats, elementXp: { ...stats.elementXp } };
}
