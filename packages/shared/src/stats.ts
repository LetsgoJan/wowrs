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

export const DEFAULT_PLAYER_STATS: Stats = {
  maxHealth: 100,
  regenPercent: DEFAULT_REGEN_PERCENT,
  armour: 0,
  attack: 10,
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
