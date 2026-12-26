import {
  BOSS_RESPAWN_MS,
  DEFAULT_NPC_AGGRO_RANGE,
  DEFAULT_NPC_LEASH_RANGE,
  DEFAULT_NPC_SPEED,
  MAX_NPC_RESPAWN_MS,
  MIN_NPC_RESPAWN_MS,
  NPC_RESPAWN_MS_PER_LEVEL,
} from "./constants";
import { isBoss } from "./bosses";
import type { CombatStyle } from "./combatStyles";
import type { Element } from "./elements";
import { WIZARD_NAME } from "./spells";
import { BANKER } from "./bank";
import { CAPTAIN } from "./barracks";
import { SHOPKEEPER } from "./generalStore";
import { JOB_NPC_NAMES } from "./jobStations";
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

/** NPC stats: default regen, no armour. `level`: see Stats. */
function npcStats(maxHealth: number, attack: number, level: number): Stats {
  return { maxHealth, regenPercent: DEFAULT_REGEN_PERCENT, armour: 0, attack, elementXp: perElement(0), level };
}

/** The grown-up NPC types (in Frelyord). */
const GROWN_UP_NPC_TYPES: readonly NpcType[] = [
  {
    name: "Goblin",
    radius: 8,
    element: "earth",
    stats: npcStats(385, 15, 20),
    speed: DEFAULT_NPC_SPEED,
    aggroRange: DEFAULT_NPC_AGGRO_RANGE,
    leashRange: DEFAULT_NPC_LEASH_RANGE,
    spawnMarker: "goblinSpawn",
  },
  {
    name: "Frog",
    radius: 8,
    element: "water",
    stats: npcStats(270, 50, 28),
    speed: 300,
    aggroRange: 150,
    leashRange: DEFAULT_NPC_LEASH_RANGE,
    spawnMarker: "frogSpawn",
  },
  {
    name: "Ent",
    radius: 14,
    element: "nature",
    stats: npcStats(1205, 17, 30),
    speed: DEFAULT_NPC_SPEED,
    aggroRange: 200,
    leashRange: DEFAULT_NPC_LEASH_RANGE,
    spawnMarker: "entSpawn",
  },
  {
    name: "Crow",
    radius: 7,
    element: "air",
    stats: npcStats(345, 18, 22),
    speed: 200,
    aggroRange: 30,
    leashRange: DEFAULT_NPC_LEASH_RANGE,
    spawnMarker: "crowSpawn",
  },
  {
    name: "Wolf",
    radius: 10,
    element: "ice",
    stats: npcStats(365, 28, 27),
    speed: 300,
    aggroRange: 200,
    leashRange: 400,
    spawnMarker: "wolfSpawn",
  },
  {
    name: "Gollum",
    radius: 10,
    element: "earth",
    stats: npcStats(655, 89, 28),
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
    stats: npcStats(740, 97, 38),
    speed: 120,
    aggroRange: DEFAULT_NPC_AGGRO_RANGE,
    leashRange: DEFAULT_NPC_LEASH_RANGE,
    hitIntervalMs: 3000,
    burn: { damagePerSecond: 15, durationMs: 4000 },
    spawnMarker: "lavaGollumSpawn",
  },
  {
    name: "Baby Giant",
    radius: 15,
    element: "earth",
    stats: npcStats(1825, 36, 40),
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
    stats: npcStats(100_000, 500, 1000),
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
    stats: npcStats(265, 26, 24),
    speed: 260,
    aggroRange: 200,
    leashRange: 400,
    spawnMarker: "snowFoxSpawn",
  },
  {
    name: "Frost Wraith",
    radius: 11,
    element: "ice",
    stats: npcStats(525, 23, 33),
    speed: DEFAULT_NPC_SPEED,
    aggroRange: 200,
    leashRange: DEFAULT_NPC_LEASH_RANGE,
    aggroSlowPercent: 50,
    spawnMarker: "frostWraithSpawn",
  },
  {
    name: "Yeti",
    radius: 14,
    element: "ice",
    stats: npcStats(925, 101, 38),
    speed: 120,
    aggroRange: 150,
    leashRange: DEFAULT_NPC_LEASH_RANGE,
    hitIntervalMs: 3000,
    freezeMs: 1500,
    spawnMarker: "yetiSpawn",
  },
  {
    name: "Mammoth",
    radius: 20,
    element: "ice",
    stats: npcStats(3405, 45, 57),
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
    stats: npcStats(245, 19, 19),
    speed: 120,
    aggroRange: 30,
    leashRange: DEFAULT_NPC_LEASH_RANGE,
    spawnMarker: "crabSpawn",
  },
  {
    name: "Turtle",
    radius: 14,
    element: "earth",
    stats: npcStats(1905, 17, 26),
    speed: 80,
    aggroRange: 35,
    leashRange: DEFAULT_NPC_LEASH_RANGE,
    spawnMarker: "turtleSpawn",
  },
  {
    name: "Sea Lion",
    radius: 12,
    element: "water",
    stats: npcStats(655, 30, 34),
    speed: 220,
    aggroRange: 60,
    leashRange: 350,
    spawnMarker: "seaLionSpawn",
  },
  {
    name: "Water Spirit",
    radius: 10,
    element: "water",
    stats: npcStats(350, 60, 40),
    speed: 170,
    aggroRange: 200,
    leashRange: 350,
    lifeStealPercent: 100,
    spawnMarker: "waterSpiritSpawn",
  },
  {
    name: "Shark",
    radius: 16,
    element: "water",
    stats: npcStats(1755, 69, 56),
    speed: 260,
    aggroRange: 250,
    leashRange: 500,
    bloodlust: { belowHealthPercent: 50, bonusPercent: 75 },
    spawnMarker: "sharkSpawn",
  },
  {
    name: "Mosquito",
    radius: 4,
    element: "nature",
    stats: npcStats(150, 11, 21),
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
    stats: npcStats(325, 12, 21),
    speed: 100,
    aggroRange: 60,
    leashRange: DEFAULT_NPC_LEASH_RANGE,
    lifeStealPercent: 300,
    spawnMarker: "leechSpawn",
  },
  {
    name: "Swamp Toad",
    radius: 11,
    element: "nature",
    stats: npcStats(460, 16, 31),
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
    stats: npcStats(1240, 46, 42),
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
    stats: npcStats(4420, 55, 61),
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
    stats: npcStats(650, 30, 40),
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
    stats: npcStats(800, 45, 44),
    speed: 280,
    aggroRange: 180,
    leashRange: 450,
    spawnMarker: "harpySpawn",
  },
  {
    name: "Snow Leopard",
    radius: 11,
    element: "ice",
    stats: npcStats(950, 50, 48),
    speed: 310,
    aggroRange: 200,
    leashRange: 450,
    spawnMarker: "snowLeopardSpawn",
  },
  {
    name: "Storm Spirit",
    radius: 11,
    element: "air",
    stats: npcStats(1100, 60, 52),
    speed: 190,
    aggroRange: 200,
    leashRange: 350,
    spawnMarker: "stormSpiritSpawn",
  },
  {
    name: "Mountain Troll",
    radius: 16,
    element: "nature",
    stats: npcStats(2000, 45, 52),
    speed: 130,
    aggroRange: 150,
    leashRange: DEFAULT_NPC_LEASH_RANGE,
    spawnMarker: "mountainTrollSpawn",
  },
  {
    name: "Stone Golem",
    radius: 17,
    element: "earth",
    stats: npcStats(2800, 110, 54),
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
    stats: npcStats(9000, 120, 120),
    switchesElement: { elements: ["fire", "lava"], everyMs: 3000 },
    speed: 140,
    aggroRange: 400,
    leashRange: 800,
    hitIntervalMs: 2000,
    burn: { damagePerSecond: 40, durationMs: 4000 },
    shootingRangeFactor: 2,
    fullAttackOnEach: true, // its breath reaches everybody who fights it: one projectile at each
    spawnMarker: "dragonSpawn",
  },
  {
    // The deep Frelyord (see Frelyord in docs/DESIGN.md): the heart of the biomes.
    name: "Fire Imp",
    radius: 7,
    element: "fire",
    stats: npcStats(520, 24, 32),
    speed: 230,
    aggroRange: 150,
    leashRange: 400,
    spawnMarker: "fireImpSpawn",
  },
  {
    name: "Fire Elemental",
    radius: 13,
    element: "fire",
    stats: npcStats(2400, 95, 56),
    speed: 130,
    aggroRange: 150,
    leashRange: 350,
    hitIntervalMs: 2000,
    burn: { damagePerSecond: 25, durationMs: 4000 },
    spawnMarker: "fireElementalSpawn",
  },
  {
    name: "Magma Golem",
    radius: 16,
    element: "lava",
    stats: npcStats(3200, 130, 60),
    speed: 90,
    aggroRange: 120,
    leashRange: DEFAULT_NPC_LEASH_RANGE,
    hitIntervalMs: 3000,
    burn: { damagePerSecond: 25, durationMs: 4000 },
    spawnMarker: "magmaGolemSpawn",
  },
  {
    name: "Elder Ent",
    radius: 17,
    element: "nature",
    stats: npcStats(3000, 40, 56),
    speed: 120,
    aggroRange: 200,
    leashRange: DEFAULT_NPC_LEASH_RANGE,
    spawnMarker: "elderEntSpawn",
  },
  {
    name: "Granite Golem",
    radius: 17,
    element: "earth",
    stats: npcStats(3600, 120, 60),
    speed: 80,
    aggroRange: 150,
    leashRange: DEFAULT_NPC_LEASH_RANGE,
    hitIntervalMs: 3000,
    spawnMarker: "graniteGolemSpawn",
  },
];

/** The NPC types of the hearts of the biomes of Frelyord, near the altars. */
export const HEART_NPCS: readonly string[] = ["Fire Imp", "Fire Elemental", "Magma Golem", "Elder Ent", "Granite Golem"];

/** The names of the NPC types of the mountains, Stonecrown and Frostpeak, that do not live in Frelyord. */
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

/** How long after its death an NPC of this type comes back: the higher its level, the longer. A boss always takes the same time. */
export function npcRespawnMs(type: Pick<NpcType, "name" | "stats">): number {
  if (isBoss(type.name)) return BOSS_RESPAWN_MS;
  const ms = (type.stats.level ?? 1) * NPC_RESPAWN_MS_PER_LEVEL;
  return Math.min(MAX_NPC_RESPAWN_MS, Math.max(MIN_NPC_RESPAWN_MS, ms));
}

/** The strong NPCs of the lands around the town: from the middle of the game to the strongest that one player can defeat. */
export const FAR_NPC_TYPES: readonly NpcType[] = [
  // For players in the middle of the game. All of them are faster than a player who shoots, or shoot themselves.
  {
    name: "Salamander",
    radius: 13,
    element: "fire",
    stats: npcStats(2300, 75, 54),
    speed: 215,
    aggroRange: 160,
    leashRange: 400,
    spawnMarker: "salamanderSpawn",
  },
  {
    name: "Lava Serpent",
    radius: 14,
    element: "lava",
    stats: npcStats(2200, 82, 53),
    speed: 170,
    aggroRange: 200,
    leashRange: 400,
    style: "ranged",
    spawnMarker: "lavaSerpentSpawn",
  },
  {
    name: "Cave Bear",
    radius: 16,
    element: "earth",
    stats: npcStats(2400, 70, 52),
    speed: 230,
    aggroRange: 120,
    leashRange: 400,
    spawnMarker: "caveBearSpawn",
  },
  {
    name: "Dire Boar",
    radius: 12,
    element: "nature",
    stats: npcStats(2200, 70, 53),
    speed: 270,
    aggroRange: 150,
    leashRange: 450,
    spawnMarker: "direBoarSpawn",
  },
  {
    name: "Frost Archer",
    radius: 10,
    element: "ice",
    stats: npcStats(2200, 85, 55),
    speed: 180,
    aggroRange: 220,
    leashRange: 400,
    style: "ranged",
    spawnMarker: "frostArcherSpawn",
  },
  {
    name: "Marsh Crocodile",
    radius: 16,
    element: "water",
    stats: npcStats(2500, 80, 56),
    speed: 240,
    aggroRange: 120,
    leashRange: 400,
    spawnMarker: "marshCrocodileSpawn",
  },
  {
    name: "Griffin",
    radius: 15,
    element: "air",
    stats: npcStats(2200, 70, 55),
    speed: 290,
    aggroRange: 180,
    leashRange: 500,
    spawnMarker: "griffinSpawn",
  },
  // For strong players, on the way to the end of the game.
  {
    name: "Hellhound",
    radius: 13,
    element: "fire",
    stats: npcStats(3700, 85, 68),
    speed: 280,
    aggroRange: 200,
    leashRange: 450,
    herdRange: 200,
    spawnMarker: "hellhoundSpawn",
  },
  {
    name: "Obsidian Knight",
    radius: 14,
    element: "lava",
    stats: npcStats(4600, 145, 69),
    speed: 210,
    aggroRange: 160,
    leashRange: 400,
    hitIntervalMs: 2000,
    spawnMarker: "obsidianKnightSpawn",
  },
  {
    name: "Basilisk",
    radius: 17,
    element: "earth",
    stats: npcStats(4500, 325, 68),
    speed: 150,
    aggroRange: 200,
    leashRange: 400,
    style: "magic",
    hitIntervalMs: 2000,
    aggroSlowPercent: 40,
    spawnMarker: "basiliskSpawn",
  },
  {
    name: "Giant Spider",
    radius: 15,
    element: "nature",
    stats: npcStats(4200, 60, 67),
    speed: 230,
    aggroRange: 180,
    leashRange: 450,
    style: "ranged",
    poison: { damagePerSecond: 8, durationMs: 5000, maxStacks: 5, intervalMs: 1000 },
    spawnMarker: "giantSpiderSpawn",
  },
  {
    name: "Ice Golem",
    radius: 18,
    element: "ice",
    stats: npcStats(4500, 150, 68),
    speed: 195,
    aggroRange: 150,
    leashRange: 400,
    hitIntervalMs: 3000,
    freezeMs: 1500,
    spawnMarker: "iceGolemSpawn",
  },
  {
    name: "Siren",
    radius: 11,
    element: "water",
    stats: npcStats(4300, 130, 69),
    speed: 180,
    aggroRange: 220,
    leashRange: 400,
    style: "magic",
    lifeStealPercent: 100,
    spawnMarker: "sirenSpawn",
  },
  {
    name: "Djinn",
    radius: 13,
    element: "air",
    stats: npcStats(4200, 175, 67),
    speed: 220,
    aggroRange: 200,
    leashRange: 450,
    style: "magic",
    spawnMarker: "djinnSpawn",
  },
  // For the end of the game.
  {
    name: "Phoenix",
    radius: 15,
    element: "fire",
    stats: npcStats(6500, 50, 82),
    speed: 230,
    aggroRange: 220,
    leashRange: 500,
    style: "ranged",
    burn: { damagePerSecond: 25, durationMs: 4000 },
    spawnMarker: "phoenixSpawn",
  },
  {
    name: "Ember Wyrm",
    radius: 19,
    element: "lava",
    stats: npcStats(6100, 370, 80),
    speed: 180,
    aggroRange: 220,
    leashRange: 450,
    style: "magic",
    hitIntervalMs: 2000,
    burn: { damagePerSecond: 30, durationMs: 4000 },
    spawnMarker: "emberWyrmSpawn",
  },
  {
    name: "Burrower",
    radius: 16,
    element: "earth",
    stats: npcStats(5700, 74, 79),
    speed: 270,
    aggroRange: 120,
    leashRange: 450,
    spawnMarker: "burrowerSpawn",
  },
  {
    name: "Forest Guardian",
    radius: 20,
    element: "nature",
    stats: npcStats(6400, 145, 81),
    speed: 150,
    aggroRange: 200,
    leashRange: 400,
    style: "magic",
    constantRegenPercent: 0.8,
    spawnMarker: "forestGuardianSpawn",
  },
  {
    name: "Sabertooth",
    radius: 15,
    element: "ice",
    stats: npcStats(5500, 58, 80),
    speed: 300,
    aggroRange: 220,
    leashRange: 500,
    bloodlust: { belowHealthPercent: 50, bonusPercent: 100 },
    spawnMarker: "sabertoothSpawn",
  },
  {
    name: "Sea Serpent",
    radius: 18,
    element: "water",
    stats: npcStats(6100, 102, 81),
    speed: 230,
    aggroRange: 220,
    leashRange: 450,
    style: "ranged",
    spawnMarker: "seaSerpentSpawn",
  },
  {
    name: "Thunderbird",
    radius: 17,
    element: "air",
    stats: npcStats(5800, 108, 80),
    speed: 300,
    aggroRange: 250,
    leashRange: 550,
    style: "ranged",
    spawnMarker: "thunderbirdSpawn",
  },
  // The strongest that one player can defeat.
  {
    name: "Inferno Titan",
    radius: 24,
    element: "fire",
    stats: npcStats(8500, 360, 92),
    speed: 150,
    aggroRange: 220,
    leashRange: 450,
    style: "magic",
    hitIntervalMs: 2000,
    burn: { damagePerSecond: 40, durationMs: 4000 },
    spawnMarker: "infernoTitanSpawn",
  },
  {
    name: "Volcano Colossus",
    radius: 25,
    element: "lava",
    stats: npcStats(9500, 130, 93),
    speed: 190,
    aggroRange: 180,
    leashRange: 450,
    hitIntervalMs: 3000,
    burn: { damagePerSecond: 20, durationMs: 4000 },
    spawnMarker: "volcanoColossusSpawn",
  },
  {
    name: "Mountain King",
    radius: 21,
    element: "earth",
    stats: npcStats(8800, 165, 91),
    speed: 210,
    aggroRange: 180,
    leashRange: 450,
    hitIntervalMs: 2500,
    fullAttackOnEach: true, // his hammer makes the ground shake all around him
    spawnMarker: "mountainKingSpawn",
  },
  {
    name: "Wyvern",
    radius: 20,
    element: "nature",
    stats: npcStats(7500, 44, 90),
    speed: 280,
    aggroRange: 250,
    leashRange: 550,
    style: "ranged",
    poison: { damagePerSecond: 12, durationMs: 5000, maxStacks: 5, intervalMs: 1000 },
    spawnMarker: "wyvernSpawn",
  },
  {
    name: "Frost Giant",
    radius: 24,
    element: "ice",
    stats: npcStats(8900, 130, 92),
    speed: 215,
    aggroRange: 180,
    leashRange: 450,
    hitIntervalMs: 3000,
    freezeMs: 1500,
    spawnMarker: "frostGiantSpawn",
  },
  {
    name: "Kraken",
    radius: 24,
    element: "water",
    stats: npcStats(8100, 49, 91),
    speed: 215,
    aggroRange: 180,
    leashRange: 450,
    fullAttackOnEach: true, // arms on all sides
    lifeStealPercent: 100,
    spawnMarker: "krakenSpawn",
  },
  {
    name: "Tempest Lord",
    radius: 17,
    element: "air",
    stats: npcStats(8200, 150, 92),
    speed: 200,
    aggroRange: 300,
    leashRange: 650,
    style: "magic",
    shootingRangeFactor: 1.8,
    lifeStealPercent: 75,
    spawnMarker: "tempestLordSpawn",
  },
];

/** All NPC types. Their names are forbidden as player names. */
export const NPC_TYPES: readonly NpcType[] = [
  ...GROWN_UP_NPC_TYPES,
  ...FAR_NPC_TYPES,
  baby("Goblin", npcStats(50, 5, 1), "babyGoblinSpawn"),
  baby("Mosquito", npcStats(25, 4, 2), "babyMosquitoSpawn"),
  baby("Crow", npcStats(70, 7, 3), "babyCrowSpawn"),
  baby("Crab", npcStats(60, 8, 4), "babyCrabSpawn"),
  baby("Snow Fox", npcStats(80, 12, 6), "babySnowFoxSpawn"),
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
