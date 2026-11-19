import { ELEMENTS, type Element } from "./elements";

export type ElementLevels = Record<Element, number>;

/** De stats van een bal (speler of NPC). Current health en actief element staan in de state. */
export interface Stats {
  maxHealth: number;
  /** Regeneratie per seconde, in procent van de maximale health. */
  regenPercent: number;
  armour: number;
  attack: number;
  elementLevels: ElementLevels;
}

/** Element levels met voor elk element dezelfde waarde. */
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

/** Total level = som van alle element levels. */
export function totalLevel(levels: ElementLevels): number {
  return ELEMENTS.reduce((sum, e) => sum + levels[e], 0);
}

/** Health die er per seconde bijkomt tijdens regeneratie. */
export function regenPerSecond(stats: Pick<Stats, "maxHealth" | "regenPercent">): number {
  return (stats.maxHealth * stats.regenPercent) / 100;
}

/** Diepe kopie, zodat ballen nooit dezelfde stats-objecten delen. */
export function cloneStats(stats: Stats): Stats {
  return { ...stats, elementLevels: { ...stats.elementLevels } };
}
