import { DEFAULT_NPC_AGGRO_RANGE, DEFAULT_NPC_LEASH_RANGE, DEFAULT_NPC_SPEED } from "./constants";
import type { Element } from "./elements";
import { WIZARD_NAME } from "./spells";
import { JOB_NPC_NAMES } from "./jobStations";
import { xpForLevel } from "./levels";
import type { Marker } from "./map";
import { DEFAULT_REGEN_PERCENT, perElement, type Stats } from "./stats";

export interface NpcType {
  name: string;
  /** Radius of its ball (for collisions and touching), and how big it is drawn. */
  radius: number;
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
  /**
   * Special: this NPC does not deal its damage continuously but in hits, one every this many
   * milliseconds while fighting; its attack is then the damage per hit.
   */
  hitIntervalMs?: number;
  /** Special: after each hit the target burns: this much damage per second, for this long. */
  burn?: { damagePerSecond: number; durationMs: number };
  /**
   * Special: deals `bonusPercent` more damage to a target whose health is below
   * `belowHealthPercent` of its max health (on top of the elemental bonus).
   */
  bloodlust?: { belowHealthPercent: number; bonusPercent: number };
  /** Special: heals by this percentage of the damage it actually deals. */
  lifeStealPercent?: number;
  /**
   * Special: as soon as it starts fighting and then every `intervalMs` while fighting, every
   * opponent gets a stack of poison: `damagePerSecond` for `durationMs`. Stacks add up, to at
   * most `maxStacks`; a new stack then replaces the one closest to running out.
   */
  poison?: { damagePerSecond: number; durationMs: number; maxStacks: number; intervalMs: number };
  /**
   * Special: regenerates this percentage of its max health per second at all times, also while
   * fighting and during the regeneration delay (after the delay its normal regeneration applies).
   */
  constantRegenPercent?: number;
  /** Special: it does not split its attack over its opponents: every opponent gets the full attack. */
  fullAttackOnEach?: boolean;
  /** Special: each hit freezes the target for this long: it cannot move or attack. */
  freezeMs?: number;
  /**
   * Special: when this NPC gets aggro on a player by itself, every NPC of its type within this
   * distance (center to center) that is not chasing anyone gets aggro on that player too.
   */
  herdRange?: number;
  /** Special: answers a crow nest (see crowNest.ts on the server). */
  answersNest?: boolean;
  /** One NPC of this type spawns on every tile with this marker when the server starts. */
  spawnMarker: Marker;
}

/** Every element at level 1, except `element` at `level`. */
function xpWithLevel(element: Element, level: number) {
  return { ...perElement(0), [element]: xpForLevel(level) };
}

/** NPC stats: default regen, no armour. */
function npcStats(maxHealth: number, attack: number, elementXp: Stats["elementXp"]): Stats {
  return { maxHealth, regenPercent: DEFAULT_REGEN_PERCENT, armour: 0, attack, elementXp };
}

/** The grown-up NPC types (in Frelyord). */
const GROWN_UP_NPC_TYPES: readonly NpcType[] = [
  {
    name: "Goblin",
    radius: 8,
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
    radius: 8,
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
    radius: 14,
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
  {
    name: "Crow",
    radius: 7,
    element: "steam",
    stats: npcStats(70, 7, xpWithLevel("steam", 3)),
    speed: 200,
    aggroRange: DEFAULT_NPC_AGGRO_RANGE,
    leashRange: 800, // crows called by their nest come from up to 700 units away
    answersNest: true,
    spawnMarker: "crowSpawn",
  },
  {
    name: "Wolf",
    radius: 10,
    element: "ice",
    stats: npcStats(150, 15, xpWithLevel("ice", 10)),
    speed: 300,
    aggroRange: 150,
    leashRange: 400,
    spawnMarker: "wolfSpawn",
  },
  {
    name: "Gollum",
    radius: 10,
    element: "earth",
    stats: npcStats(400, 60, xpWithLevel("earth", 20)),
    speed: 120,
    aggroRange: DEFAULT_NPC_AGGRO_RANGE,
    leashRange: DEFAULT_NPC_LEASH_RANGE,
    hitIntervalMs: 3000,
    spawnMarker: "gollumSpawn",
  },
  {
    name: "Lava Gollum",
    radius: 10,
    element: "lava",
    stats: npcStats(500, 70, xpWithLevel("lava", 25)),
    speed: 120,
    aggroRange: DEFAULT_NPC_AGGRO_RANGE,
    leashRange: DEFAULT_NPC_LEASH_RANGE,
    hitIntervalMs: 3000,
    burn: { damagePerSecond: 5, durationMs: 4000 },
    spawnMarker: "lavaGollumSpawn",
  },
  {
    name: "Baby Giant",
    radius: 15,
    element: "earth",
    stats: npcStats(1500, 30, xpWithLevel("earth", 40)),
    speed: 130,
    aggroRange: 150,
    leashRange: DEFAULT_NPC_LEASH_RANGE,
    spawnMarker: "babyGiantSpawn",
  },
  {
    // Meant to be befriended rather than defeated (how is an open question). It never
    // chases anyone (aggro range 0), but fights back when touched.
    name: "Giant",
    radius: 26,
    element: "earth",
    stats: npcStats(100_000, 500, xpWithLevel("earth", 99)),
    speed: 100,
    aggroRange: 0,
    leashRange: DEFAULT_NPC_LEASH_RANGE,
    spawnMarker: "giantSpawn",
  },
  {
    name: "Snow Fox",
    radius: 8,
    element: "ice",
    stats: npcStats(80, 12, xpWithLevel("ice", 6)),
    speed: 260,
    aggroRange: 150,
    leashRange: 400,
    spawnMarker: "snowFoxSpawn",
  },
  {
    name: "Frost Wraith",
    radius: 11,
    element: "ice",
    stats: npcStats(300, 15, xpWithLevel("ice", 18)),
    speed: DEFAULT_NPC_SPEED,
    aggroRange: 200,
    leashRange: DEFAULT_NPC_LEASH_RANGE,
    aggroSlowPercent: 40,
    spawnMarker: "frostWraithSpawn",
  },
  {
    name: "Yeti",
    radius: 14,
    element: "ice",
    stats: npcStats(700, 80, xpWithLevel("ice", 32)),
    speed: 120,
    aggroRange: DEFAULT_NPC_AGGRO_RANGE,
    leashRange: DEFAULT_NPC_LEASH_RANGE,
    hitIntervalMs: 3000,
    freezeMs: 1000,
    spawnMarker: "yetiSpawn",
  },
  {
    name: "Mammoth",
    radius: 20,
    element: "ice",
    stats: npcStats(3000, 40, xpWithLevel("ice", 50)),
    speed: 110,
    aggroRange: 30,
    leashRange: 450,
    herdRange: 400,
    spawnMarker: "mammothSpawn",
  },
  {
    name: "Crab",
    radius: 6,
    element: "water",
    stats: npcStats(60, 8, xpWithLevel("water", 4)),
    speed: 120,
    aggroRange: 80,
    leashRange: DEFAULT_NPC_LEASH_RANGE,
    spawnMarker: "crabSpawn",
  },
  {
    name: "Turtle",
    radius: 14,
    element: "earth",
    stats: npcStats(1200, 12, xpWithLevel("earth", 22)),
    speed: 80,
    aggroRange: DEFAULT_NPC_AGGRO_RANGE,
    leashRange: DEFAULT_NPC_LEASH_RANGE,
    spawnMarker: "turtleSpawn",
  },
  {
    name: "Sea Lion",
    radius: 12,
    element: "water",
    stats: npcStats(400, 20, xpWithLevel("water", 20)),
    speed: 220,
    aggroRange: 120,
    leashRange: 350,
    spawnMarker: "seaLionSpawn",
  },
  {
    name: "Water Spirit",
    radius: 10,
    element: "water",
    stats: npcStats(250, 45, xpWithLevel("water", 28)),
    speed: 170,
    aggroRange: 150,
    leashRange: 350,
    lifeStealPercent: 50,
    spawnMarker: "waterSpiritSpawn",
  },
  {
    name: "Shark",
    radius: 16,
    element: "water",
    stats: npcStats(1500, 60, xpWithLevel("water", 45)),
    speed: 260,
    aggroRange: 180,
    leashRange: 500,
    bloodlust: { belowHealthPercent: 50, bonusPercent: 50 },
    spawnMarker: "sharkSpawn",
  },
  {
    name: "Mosquito",
    radius: 4,
    element: "nature",
    stats: npcStats(25, 4, xpWithLevel("nature", 2)),
    speed: 280,
    aggroRange: 120,
    leashRange: 400,
    herdRange: 300, // a swarm
    spawnMarker: "mosquitoSpawn",
  },
  {
    name: "Leech",
    radius: 6,
    element: "water",
    stats: npcStats(120, 6, xpWithLevel("water", 8)),
    speed: 100,
    aggroRange: 60,
    leashRange: DEFAULT_NPC_LEASH_RANGE,
    lifeStealPercent: 100,
    spawnMarker: "leechSpawn",
  },
  {
    name: "Swamp Toad",
    radius: 11,
    element: "nature",
    stats: npcStats(250, 10, xpWithLevel("nature", 16)),
    speed: DEFAULT_NPC_SPEED,
    aggroRange: DEFAULT_NPC_AGGRO_RANGE,
    leashRange: DEFAULT_NPC_LEASH_RANGE,
    poison: { damagePerSecond: 2, durationMs: 5000, maxStacks: 5, intervalMs: 1000 },
    spawnMarker: "swampToadSpawn",
  },
  {
    name: "Bog Troll",
    radius: 14,
    element: "earth",
    stats: npcStats(900, 35, xpWithLevel("earth", 30)),
    speed: 120,
    aggroRange: DEFAULT_NPC_AGGRO_RANGE,
    leashRange: DEFAULT_NPC_LEASH_RANGE,
    constantRegenPercent: 3,
    spawnMarker: "bogTrollSpawn",
  },
  {
    name: "Hydra",
    radius: 20,
    element: "nature",
    stats: npcStats(4000, 50, xpWithLevel("nature", 55)),
    speed: 90,
    aggroRange: 150,
    leashRange: DEFAULT_NPC_LEASH_RANGE,
    fullAttackOnEach: true, // many heads
    spawnMarker: "hydraSpawn",
  },
];

/** How much smaller a baby NPC is than the grown-up version. */
export const BABY_SIZE = 0.75;

/**
 * A baby NPC (around the starter town): a weak, smaller version of a grown-up NPC of Frelyord,
 * with its own stats but the same speed, ranges and specials.
 */
function baby(grownUp: string, stats: Stats, spawnMarker: Marker): NpcType {
  const type = GROWN_UP_NPC_TYPES.find((t) => t.name === grownUp)!;
  return { ...type, name: `Baby ${grownUp}`, radius: type.radius * BABY_SIZE, stats, spawnMarker };
}

/** All NPC types. Their names are forbidden as player names. */
export const NPC_TYPES: readonly NpcType[] = [
  ...GROWN_UP_NPC_TYPES,
  baby("Goblin", npcStats(50, 5, perElement(0)), "babyGoblinSpawn"),
  baby("Mosquito", npcStats(25, 4, xpWithLevel("nature", 2)), "babyMosquitoSpawn"),
  baby("Crow", npcStats(70, 7, xpWithLevel("steam", 3)), "babyCrowSpawn"),
  baby("Crab", npcStats(60, 8, xpWithLevel("water", 4)), "babyCrabSpawn"),
  baby("Snow Fox", npcStats(80, 12, xpWithLevel("ice", 6)), "babySnowFoxSpawn"),
];

/** Is this an NPC name? Case-insensitive. */
export function isNpcName(name: string): boolean {
  const lower = name.toLowerCase();
  return (
    lower === WIZARD_NAME.toLowerCase() ||
    NPC_TYPES.some((t) => t.name.toLowerCase() === lower) ||
    JOB_NPC_NAMES.some((n) => n.toLowerCase() === lower)
  );
}
