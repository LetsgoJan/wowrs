import type { Element } from "./elements";
import { DEFAULT_REGEN_PERCENT, uniformElementLevels, type Stats } from "./stats";

export interface NpcType {
  name: string;
  element: Element;
  stats: Stats;
  /** How many are placed in the world when the server starts. */
  spawnCount: number;
}

/** All NPC types. Their names are forbidden as player names. */
export const NPC_TYPES: readonly NpcType[] = [
  {
    name: "Goblin",
    element: "earth",
    stats: {
      maxHealth: 50,
      regenPercent: DEFAULT_REGEN_PERCENT,
      armour: 0,
      attack: 5,
      elementLevels: { ...uniformElementLevels(0), earth: 1 },
    },
    spawnCount: 10,
  },
];

/** NPCs never spawn within this distance of the center of the world. */
export const NPC_SPAWN_MIN_DISTANCE_FROM_CENTER = 200;

/** Is this an NPC name? Case-insensitive. */
export function isNpcName(name: string): boolean {
  const lower = name.toLowerCase();
  return NPC_TYPES.some((t) => t.name.toLowerCase() === lower);
}
