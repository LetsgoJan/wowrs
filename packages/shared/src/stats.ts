import { ELEMENTS, type Element } from "./elements";

export type ElementLevels = Record<Element, number>;

/** The stats of a ball (player or NPC). Current health and active element live in the state. */
export interface Stats {
  maxHealth: number;
  /** Regeneration per second, as a percentage of max health. */
  regenPercent: number;
  armour: number;
  attack: number;
  elementLevels: ElementLevels;
}

/** Element levels with the same value for every element. */
export function uniformElementLevels(level: number): ElementLevels {
  return Object.fromEntries(ELEMENTS.map((e) => [e, level])) as ElementLevels;
}

export const DEFAULT_REGEN_PERCENT = 5;

export const DEFAULT_PLAYER_STATS: Stats = {
  maxHealth: 100,
  regenPercent: DEFAULT_REGEN_PERCENT,
  armour: 0,
  attack: 10,
  elementLevels: uniformElementLevels(1),
};

/** Total level = sum of all element levels. */
export function totalLevel(levels: ElementLevels): number {
  return ELEMENTS.reduce((sum, e) => sum + levels[e], 0);
}

/** Health gained per second while regenerating. */
export function regenPerSecond(stats: Pick<Stats, "maxHealth" | "regenPercent">): number {
  return (stats.maxHealth * stats.regenPercent) / 100;
}

/** Deep copy, so balls never share stats objects. */
export function cloneStats(stats: Stats): Stats {
  return { ...stats, elementLevels: { ...stats.elementLevels } };
}
