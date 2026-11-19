import type { Element } from "./elements";

export interface NpcType {
  name: string;
  maxHealth: number;
  element: Element;
  /** Hoeveel er bij de start van de server in de wereld komen. */
  spawnCount: number;
}

/** Alle NPC-soorten. Hun namen zijn verboden als spelersnaam. */
export const NPC_TYPES: readonly NpcType[] = [
  { name: "Goblin", maxHealth: 50, element: "aarde", spawnCount: 10 },
];

/** NPC's spawnen nooit binnen deze afstand van het midden van de wereld. */
export const NPC_SPAWN_MIN_DISTANCE_FROM_CENTER = 200;

/** Is dit een NPC-naam? Niet hoofdlettergevoelig. */
export function isNpcName(name: string): boolean {
  const lower = name.toLowerCase();
  return NPC_TYPES.some((t) => t.name.toLowerCase() === lower);
}
