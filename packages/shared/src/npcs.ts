import { DEFAULT_NPC_AGGRO_RANGE, DEFAULT_NPC_LEASH_RANGE, DEFAULT_NPC_SPEED } from "./constants";
import type { Element } from "./elements";
import { xpForLevel } from "./levels";
import type { Marker } from "./map";
import { DEFAULT_REGEN_PERCENT, perElement, type Stats } from "./stats";

export interface NpcType {
  name: string;
  element: Element;
  stats: Stats;
  /** Movement speed in units per second. */
  speed: number;
  /** Distance (center to center) within which this NPC starts chasing a player. */
  aggroRange: number;
  /** A chasing NPC returns home when its target is further away than this. */
  leashRange: number;
  /**
   * Special: the player this NPC has aggro on moves this percentage slower.
   * Several slows multiply (two 25% slows: 0.75 x 0.75 of the speed).
   */
  aggroSlowPercent?: number;
  /** One NPC of this type spawns on every tile with this marker when the server starts. */
  spawnMarker: Marker;
}

/** Every element at level 1, except `element` at `level`. */
function xpWithLevel(element: Element, level: number) {
  return { ...perElement(0), [element]: xpForLevel(level) };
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
      elementXp: perElement(0), // every element at level 1
    },
    speed: DEFAULT_NPC_SPEED,
    aggroRange: DEFAULT_NPC_AGGRO_RANGE,
    leashRange: DEFAULT_NPC_LEASH_RANGE,
    spawnMarker: "goblinSpawn",
  },
  {
    name: "Frog",
    element: "water",
    stats: {
      maxHealth: 100,
      regenPercent: DEFAULT_REGEN_PERCENT,
      armour: 0,
      attack: 25,
      elementXp: xpWithLevel("water", 8),
    },
    speed: 300,
    aggroRange: DEFAULT_NPC_AGGRO_RANGE,
    leashRange: DEFAULT_NPC_LEASH_RANGE,
    spawnMarker: "frogSpawn",
  },
  {
    name: "Ent",
    element: "nature",
    stats: {
      maxHealth: 600,
      regenPercent: DEFAULT_REGEN_PERCENT,
      armour: 0,
      attack: 10,
      elementXp: xpWithLevel("nature", 14),
    },
    speed: DEFAULT_NPC_SPEED,
    aggroRange: 200,
    leashRange: DEFAULT_NPC_LEASH_RANGE,
    aggroSlowPercent: 25,
    spawnMarker: "entSpawn",
  },
];

/** Is this an NPC name? Case-insensitive. */
export function isNpcName(name: string): boolean {
  const lower = name.toLowerCase();
  return NPC_TYPES.some((t) => t.name.toLowerCase() === lower);
}
