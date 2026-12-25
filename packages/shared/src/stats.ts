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
  /**
   * Only for NPCs: how hard it is to defeat, the number in its label. It has nothing to do with XP and has no maximum
   * (MAX_LEVEL is for players): bosses for a group are far above it.
   */
  level?: number;
}

/** A value per element, the same for every element. */
export function perElement(value: number): PerElement {
  return Object.fromEntries(ELEMENTS.map((e) => [e, value])) as PerElement;
}

export const DEFAULT_REGEN_PERCENT = 5;

/**
 * A player's max health is this plus PLAYER_HEALTH_PER_LEVEL per total level, divided by HEALTH_LEVELS_PER_STEP
 * (the total level counts every element in all three combat styles), rounded down.
 */
export const PLAYER_BASE_HEALTH = 65;

export const PLAYER_HEALTH_PER_LEVEL = 5;
export const HEALTH_LEVELS_PER_STEP = 3;

/** A player's attack is this plus the levels of its active element (see styleAttackLevel). */
export const PLAYER_BASE_ATTACK = 9;

/** The total level of a new player: 7 elements in 3 combat styles, all at level 1. */
export const START_TOTAL_LEVEL = 21;

export function playerMaxHealth(totalLevel: number): number {
  return PLAYER_BASE_HEALTH + Math.floor((totalLevel * PLAYER_HEALTH_PER_LEVEL) / HEALTH_LEVELS_PER_STEP);
}

export function playerAttack(attackLevel: number): number {
  return PLAYER_BASE_ATTACK + attackLevel;
}

/** The stats of a player that do not follow from their levels. */
export type PlayerBaseStats = Omit<Stats, "maxHealth" | "attack">;

export const DEFAULT_PLAYER_STATS: Stats = {
  maxHealth: playerMaxHealth(START_TOTAL_LEVEL), // every level at 1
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
