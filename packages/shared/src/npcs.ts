import type { Element } from "./elements";
import { DEFAULT_REGEN_PERCENT, uniformElementLevels, type Stats } from "./stats";

export interface NpcType {
  name: string;
  element: Element;
  stats: Stats;
  /** Hoeveel er bij de start van de server in de wereld komen. */
  spawnCount: number;
}

/** Alle NPC-soorten. Hun namen zijn verboden als spelersnaam. */
export const NPC_TYPES: readonly NpcType[] = [
  {
    name: "Goblin",
    element: "aarde",
    stats: {
      maxHealth: 50,
      regenPercent: DEFAULT_REGEN_PERCENT,
      armour: 0,
      attack: 5,
      elementLevels: { ...uniformElementLevels(0), aarde: 1 },
    },
    spawnCount: 10,
  },
];

/** NPC's spawnen nooit binnen deze afstand van het midden van de wereld. */
export const NPC_SPAWN_MIN_DISTANCE_FROM_CENTER = 200;

/** Is dit een NPC-naam? Niet hoofdlettergevoelig. */
export function isNpcName(name: string): boolean {
  const lower = name.toLowerCase();
  return NPC_TYPES.some((t) => t.name.toLowerCase() === lower);
}
