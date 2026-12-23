import { DEFAULT_NPC_AGGRO_RANGE, DEFAULT_NPC_LEASH_RANGE, DEFAULT_NPC_SPEED } from "./constants";
import type { CombatStyle } from "./combatStyles";
import type { Element } from "./elements";
import { WIZARD_NAME } from "./spells";
import { BANKER } from "./bank";
import { CAPTAIN } from "./barracks";
import { SHOPKEEPER } from "./generalStore";
import { JOB_NPC_NAMES } from "./jobStations";
import { xpForLevel } from "./levels";
import type { Marker } from "./map";
import type { ItemType } from "./inventory";
import { ELDERGROVE_BOSS_NAMES } from "./eldergroveBoss";
import { QUEST_NPC_NAMES } from "./fortyPaces";
import { DEFAULT_REGEN_PERCENT, perElement, type Stats } from "./stats";

/** The races of NPCs, and what is special about all of them. */
export const NPC_RACES = {
  /** From the bottom of the sea. They attack the village (a quest battle): they also come for a player that stands still. */
  seaMonster: { chasesStillPlayers: true },
} as const;
export type NpcRace = keyof typeof NPC_RACES;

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
   * Special: this NPC attacks slowly but hard: one hit of its full attack every this many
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
  /** Special: it attacks everybody around it: a swing goes all around, and a projectile goes to each who fights it. */
  fullAttackOnEach?: boolean;
  /** Special: each hit freezes the target for this long: it cannot move or attack. */
  freezeMs?: number;
  /**
   * Special: when this NPC gets aggro on a player by itself, or because the player hurt it, every NPC of its type within this
   * distance (center to center) that is not chasing anyone gets aggro on that player too.
   */
  herdRange?: number;
  /** Special: a player carrying this item is its friend: it never gets aggro on them, and touching it starts no fight. */
  spares?: ItemType;
  /** How it fights: with swings (melee, the default), or by shooting (ranged, magic). See Combat styles. */
  style?: CombatStyle;
  /** Special (ranged and magic): its projectiles fly this many times as far, and it shoots from this many times as far. */
  shootingRangeFactor?: number;
  /** Special: it changes to the next of these elements (and after the last to the first) every `everyMs`, always. It starts as `element`, the first. */
  switchesElement?: { elements: readonly Element[]; everyMs: number };
  /** The race it belongs to, with what all NPCs of that race have in common (see NPC_RACES). */
  race?: NpcRace;
  /** One NPC of this type spawns on every tile with this marker when the server starts. */
  spawnMarker: Marker;
}

/** An NPC that does not live on a spawn tile: something calls it (a quest), and it does not respawn. */
export type CalledNpcType = Omit<NpcType, "spawnMarker">;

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
      maxHealth: 385,
      regenPercent: DEFAULT_REGEN_PERCENT,
      armour: 0,
      attack: 15,
      elementXp: xpWithLevel("earth", 20),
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
      maxHealth: 270,
      regenPercent: DEFAULT_REGEN_PERCENT,
      armour: 0,
      attack: 50,
      elementXp: xpWithLevel("water", 25),
    },
    speed: 300,
    aggroRange: 150,
    leashRange: DEFAULT_NPC_LEASH_RANGE,
    spawnMarker: "frogSpawn",
  },
  {
    name: "Ent",
    radius: 14,
    element: "nature",
    stats: {
      maxHealth: 1205,
      regenPercent: DEFAULT_REGEN_PERCENT,
      armour: 0,
      attack: 17,
      elementXp: xpWithLevel("nature", 30),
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
    element: "air",
    stats: npcStats(345, 18, xpWithLevel("air", 22)),
    speed: 200,
    aggroRange: 30,
    leashRange: DEFAULT_NPC_LEASH_RANGE,
    spawnMarker: "crowSpawn",
  },
  {
    name: "Wolf",
    radius: 10,
    element: "ice",
    stats: npcStats(365, 28, xpWithLevel("ice", 27)),
    speed: 300,
    aggroRange: 200,
    leashRange: 400,
    spawnMarker: "wolfSpawn",
  },
  {
    name: "Gollum",
    radius: 10,
    element: "earth",
    stats: npcStats(655, 89, xpWithLevel("earth", 34)),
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
    stats: npcStats(740, 97, xpWithLevel("lava", 38)),
    speed: 120,
    aggroRange: DEFAULT_NPC_AGGRO_RANGE,
    leashRange: DEFAULT_NPC_LEASH_RANGE,
    hitIntervalMs: 3000,
    burn: { damagePerSecond: 7, durationMs: 4000 },
    spawnMarker: "lavaGollumSpawn",
  },
  {
    name: "Baby Giant",
    radius: 15,
    element: "earth",
    stats: npcStats(1825, 36, xpWithLevel("earth", 49)),
    speed: 130,
    aggroRange: 150,
    leashRange: DEFAULT_NPC_LEASH_RANGE,
    spawnMarker: "babyGiantSpawn",
  },
  {
    // Guards the pass to the earth altar: meant to be befriended (with the Giant's Ring), not defeated.
    // Faster than a player, so nobody runs past him.
    name: "Giant",
    radius: 26,
    element: "earth",
    stats: npcStats(100_000, 500, xpWithLevel("earth", 99)),
    speed: 300,
    aggroRange: 200,
    leashRange: 400,
    spares: "giantsRing",
    spawnMarker: "giantSpawn",
  },
  {
    name: "Snow Fox",
    radius: 8,
    element: "ice",
    stats: npcStats(265, 26, xpWithLevel("ice", 24)),
    speed: 260,
    aggroRange: 200,
    leashRange: 400,
    spawnMarker: "snowFoxSpawn",
  },
  {
    name: "Frost Wraith",
    radius: 11,
    element: "ice",
    stats: npcStats(525, 23, xpWithLevel("ice", 33)),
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
    stats: npcStats(925, 101, xpWithLevel("ice", 43)),
    speed: 120,
    aggroRange: 150,
    leashRange: DEFAULT_NPC_LEASH_RANGE,
    hitIntervalMs: 3000,
    freezeMs: 1000,
    spawnMarker: "yetiSpawn",
  },
  {
    name: "Mammoth",
    radius: 20,
    element: "ice",
    stats: npcStats(3405, 45, xpWithLevel("ice", 57)),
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
    stats: npcStats(245, 19, xpWithLevel("water", 22)),
    speed: 120,
    aggroRange: 30,
    leashRange: DEFAULT_NPC_LEASH_RANGE,
    spawnMarker: "crabSpawn",
  },
  {
    name: "Turtle",
    radius: 14,
    element: "earth",
    stats: npcStats(1905, 17, xpWithLevel("earth", 36)),
    speed: 80,
    aggroRange: 35,
    leashRange: DEFAULT_NPC_LEASH_RANGE,
    spawnMarker: "turtleSpawn",
  },
  {
    name: "Sea Lion",
    radius: 12,
    element: "water",
    stats: npcStats(655, 30, xpWithLevel("water", 34)),
    speed: 220,
    aggroRange: 60,
    leashRange: 350,
    spawnMarker: "seaLionSpawn",
  },
  {
    name: "Water Spirit",
    radius: 10,
    element: "water",
    stats: npcStats(350, 60, xpWithLevel("water", 40)),
    speed: 170,
    aggroRange: 200,
    leashRange: 350,
    lifeStealPercent: 50,
    spawnMarker: "waterSpiritSpawn",
  },
  {
    name: "Shark",
    radius: 16,
    element: "water",
    stats: npcStats(1755, 69, xpWithLevel("water", 53)),
    speed: 260,
    aggroRange: 250,
    leashRange: 500,
    bloodlust: { belowHealthPercent: 50, bonusPercent: 50 },
    spawnMarker: "sharkSpawn",
  },
  {
    name: "Mosquito",
    radius: 4,
    element: "nature",
    stats: npcStats(150, 11, xpWithLevel("nature", 21)),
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
    stats: npcStats(325, 12, xpWithLevel("water", 25)),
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
    stats: npcStats(460, 16, xpWithLevel("nature", 31)),
    speed: DEFAULT_NPC_SPEED,
    aggroRange: 40,
    leashRange: DEFAULT_NPC_LEASH_RANGE,
    poison: { damagePerSecond: 3, durationMs: 5000, maxStacks: 5, intervalMs: 1000 },
    spawnMarker: "swampToadSpawn",
  },
  {
    name: "Bog Troll",
    radius: 14,
    element: "earth",
    stats: npcStats(1240, 46, xpWithLevel("earth", 42)),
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
    stats: npcStats(4420, 55, xpWithLevel("nature", 61)),
    speed: 90,
    aggroRange: 200,
    leashRange: DEFAULT_NPC_LEASH_RANGE,
    fullAttackOnEach: true, // many heads
    spawnMarker: "hydraSpawn",
  },
  // The NPCs of Stonecrown and Frostpeak, for players with an average level of 40 to 55 (see stonecrown.test.ts on the server).
  {
    name: "Mountain Goat",
    radius: 9,
    element: "earth",
    stats: npcStats(650, 30, xpWithLevel("earth", 40)),
    speed: 220,
    aggroRange: 35,
    leashRange: DEFAULT_NPC_LEASH_RANGE,
    herdRange: 150,
    spawnMarker: "mountainGoatSpawn",
  },
  {
    name: "Harpy",
    radius: 10,
    element: "air",
    stats: npcStats(800, 45, xpWithLevel("air", 44)),
    speed: 280,
    aggroRange: 180,
    leashRange: 450,
    spawnMarker: "harpySpawn",
  },
  {
    name: "Snow Leopard",
    radius: 11,
    element: "ice",
    stats: npcStats(950, 50, xpWithLevel("ice", 48)),
    speed: 310,
    aggroRange: 200,
    leashRange: 450,
    bloodlust: { belowHealthPercent: 50, bonusPercent: 50 },
    spawnMarker: "snowLeopardSpawn",
  },
  {
    name: "Storm Spirit",
    radius: 11,
    element: "air",
    stats: npcStats(1100, 60, xpWithLevel("air", 52)),
    speed: 190,
    aggroRange: 200,
    leashRange: 350,
    lifeStealPercent: 25,
    spawnMarker: "stormSpiritSpawn",
  },
  {
    name: "Mountain Troll",
    radius: 16,
    element: "nature",
    stats: npcStats(2000, 45, xpWithLevel("nature", 56)),
    speed: 130,
    aggroRange: 150,
    leashRange: DEFAULT_NPC_LEASH_RANGE,
    constantRegenPercent: 1,
    spawnMarker: "mountainTrollSpawn",
  },
  {
    name: "Stone Golem",
    radius: 17,
    element: "earth",
    stats: npcStats(2800, 110, xpWithLevel("earth", 60)),
    speed: 90,
    aggroRange: DEFAULT_NPC_AGGRO_RANGE,
    leashRange: DEFAULT_NPC_LEASH_RANGE,
    hitIntervalMs: 3000,
    spawnMarker: "stoneGolemSpawn",
  },
  {
    name: "Dragon",
    radius: 28,
    element: "fire",
    stats: npcStats(9000, 120, { ...xpWithLevel("fire", 78), lava: xpForLevel(78) }),
    switchesElement: { elements: ["fire", "lava"], everyMs: 3000 },
    speed: 140,
    aggroRange: 400,
    leashRange: 800,
    hitIntervalMs: 2000,
    burn: { damagePerSecond: 10, durationMs: 4000 },
    shootingRangeFactor: 2,
    fullAttackOnEach: true, // its breath reaches everybody who fights it: one projectile at each
    spawnMarker: "dragonSpawn",
  },
  {
    // The deep Frelyord (see Frelyord in docs/DESIGN.md): the heart of the biomes.
    name: "Fire Imp",
    radius: 7,
    element: "fire",
    stats: npcStats(520, 24, xpWithLevel("fire", 32)),
    speed: 230,
    aggroRange: 150,
    leashRange: 400,
    burn: { damagePerSecond: 5, durationMs: 3000 },
    spawnMarker: "fireImpSpawn",
  },
  {
    name: "Fire Elemental",
    radius: 13,
    element: "fire",
    stats: npcStats(2400, 95, xpWithLevel("fire", 56)),
    speed: 130,
    aggroRange: 150,
    leashRange: 350,
    hitIntervalMs: 2000,
    burn: { damagePerSecond: 10, durationMs: 4000 },
    spawnMarker: "fireElementalSpawn",
  },
  {
    name: "Magma Golem",
    radius: 16,
    element: "lava",
    stats: npcStats(3200, 130, xpWithLevel("lava", 58)),
    speed: 90,
    aggroRange: 120,
    leashRange: DEFAULT_NPC_LEASH_RANGE,
    hitIntervalMs: 3000,
    burn: { damagePerSecond: 8, durationMs: 4000 },
    spawnMarker: "magmaGolemSpawn",
  },
  {
    name: "Elder Ent",
    radius: 17,
    element: "nature",
    stats: npcStats(3000, 40, xpWithLevel("nature", 56)),
    speed: 120,
    aggroRange: 200,
    leashRange: DEFAULT_NPC_LEASH_RANGE,
    spawnMarker: "elderEntSpawn",
  },
  {
    name: "Granite Golem",
    radius: 17,
    element: "earth",
    stats: npcStats(3600, 120, xpWithLevel("earth", 58)),
    speed: 80,
    aggroRange: 150,
    leashRange: DEFAULT_NPC_LEASH_RANGE,
    hitIntervalMs: 3000,
    spawnMarker: "graniteGolemSpawn",
  },
];

/** The NPC types of the hearts of the biomes of Frelyord, near the altars. */
export const HEART_NPCS: readonly string[] = ["Fire Imp", "Fire Elemental", "Magma Golem", "Elder Ent", "Granite Golem"];

/** The names of the NPC types that live only in the mountains: Stonecrown and Frostpeak. */
export const MOUNTAIN_NPCS: readonly string[] = ["Mountain Goat", "Harpy", "Snow Leopard", "Storm Spirit", "Mountain Troll", "Stone Golem", "Dragon"];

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

/** The combat styles of the NPCs that do not fight in melee (see Combat styles in docs/DESIGN.md); babies fight like the grown-up. */
export const NPC_STYLES: Readonly<Record<string, CombatStyle>> = {
  Goblin: "ranged",
  Frog: "ranged",
  Crow: "ranged",
  "Snow Fox": "ranged",
  "Sea Lion": "ranged",
  Mosquito: "ranged",
  "Swamp Toad": "ranged",
  Harpy: "ranged",
  Dragon: "ranged",
  Ent: "magic",
  "Elder Ent": "magic",
  "Frost Wraith": "magic",
  "Water Spirit": "magic",
  "Storm Spirit": "magic",
  "Fire Imp": "magic",
  "Fire Elemental": "magic",
};

/** The combat style of an NPC type: melee unless it has another. */
export function npcStyle(type: Pick<NpcType, "style">): CombatStyle {
  return type.style ?? "melee";
}

/** All NPC types. Their names are forbidden as player names. */
export const NPC_TYPES: readonly NpcType[] = [
  ...GROWN_UP_NPC_TYPES,
  baby("Goblin", npcStats(50, 5, perElement(0)), "babyGoblinSpawn"),
  baby("Mosquito", npcStats(25, 4, xpWithLevel("nature", 2)), "babyMosquitoSpawn"),
  baby("Crow", npcStats(70, 7, xpWithLevel("air", 3)), "babyCrowSpawn"),
  baby("Crab", npcStats(60, 8, xpWithLevel("water", 4)), "babyCrabSpawn"),
  baby("Snow Fox", npcStats(80, 12, xpWithLevel("ice", 6)), "babySnowFoxSpawn"),
].map((t) => {
  const style = NPC_STYLES[t.name.replace(/^Baby /, "")];
  return style ? { ...t, style } : t;
});

/** Is this one of the baby NPCs around the starter town? The Baby Giant is not: it is an NPC of Frelyord, that only has the name. */
export function isBabyNpc(name: string): boolean {
  return name.startsWith("Baby ") && name !== "Baby Giant";
}

/** Is this an NPC name? Case-insensitive. */
export function isNpcName(name: string): boolean {
  const lower = name.toLowerCase();
  const names = [WIZARD_NAME, BANKER, SHOPKEEPER, CAPTAIN, ...NPC_TYPES.map((t) => t.name), ...JOB_NPC_NAMES, ...QUEST_NPC_NAMES, ...ELDERGROVE_BOSS_NAMES];
  return names.some((n) => n.toLowerCase() === lower);
}
