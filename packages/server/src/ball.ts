import type { Ember, ItemCooldowns } from "./bossItems";
import type { NpcBrain } from "./npcBehaviour";
import type { QuestStates } from "./quests";
import type { TutorialState } from "@prymoris/shared";
import {
  BALANCED_LEVEL,
  BALANCED_TOTAL_LEVEL,
  BALL_RADIUS,
  REGEN_DELAY_MS,
  NO_INPUT,
  bestElementLevels,
  cloneStats,
  cloneStyleXp,
  elementLevels,
  emptyStyleXp,
  perElement,
  petUnlocked,
  playerAttack,
  playerMaxHealth,
  styleAttackLevel,
  styleLevels,
  styleTotalLevel,
  totalLevel,
  xpPerElement,
  type ArenaRecord,
  type BallState,
  type Bounty,
  type Explored,
  type CombatStyle,
  type PerElement,
  type StyleXp,
  type Bank,
  type BoneBank,
  type SoloBoss,
  type Element,
  type Equipment,
  type Inventory,
  type MeleeSwing,
  type MoveInput,
  type Stats, type Counts, type Feats } from "@prymoris/shared";

/** The solo boss a player goes to; for the Wrong Skeleton also which one, and the levels of its bones. */
export type SoloChoice = { boss: Exclude<SoloBoss, "bones"> } | { boss: "bones"; skeleton: number; levels: readonly number[] };

/** An attack on a ball with a ward. */
export interface WardedHit {
  style: CombatStyle;
  element: Element;
  /** Where the attacker was: when it shot, or now for melee. */
  from: { x: number; y: number };
  /** Server time of the shot; undefined for melee (now). */
  firedAt?: number;
  /** Only for melee: the swing. */
  swing?: MeleeSwing;
}

/** What makes a ball harder to hurt than others (see eldergroveBoss.ts). */
export interface Ward {
  /** Nothing hurts it now; projectiles fly through it. */
  untouchable?: boolean;
  /** The factor of the damage, instead of the bonuses of element and combat style; undefined: those bonuses as usual. */
  factor(hit: WardedHit): number | undefined;
}

/** Internal state of a ball; element levels, total level and frozen are computed in the snapshot. */
export interface Ball extends Omit<BallState, "elementLevels" | "totalLevel" | "frozen" | "availableSpells" | "speedFactor" | "recall" | "unlocking" | "burning" | "poisoned" | "slowed" | "enraged" | "drains"> {
  /** The keys held in the last movement step that ran (players). */
  input: MoveInput;
  /** Only for players: movement steps that arrived and did not run yet, oldest first. */
  steps?: { seq: number; input: MoveInput }[];
  /** Only for players: how many steps may still run (grows with the time that passes, see World.tick). */
  stepBudget?: number;
  /** Where it was when this tick began: projectiles can hit it on its way from there (undefined: it was not there yet). */
  tickStart?: { x: number; y: number };
  /** Time since the last damage (ms). */
  msSinceDamage: number;
  /** Only for NPCs: what they are doing and where they belong. */
  brain?: NpcBrain;
  /** Only for the Eldergrove Ancient, its branches and what comes to help it: who can hurt it, and how much. */
  ward?: Ward;
  /** Only for NPCs that fight in phases: the last one. Only in that one it can die. */
  lastPhase?: number;
  /** Only for players that just came into the arena: how long nothing can hurt it yet (ms); it is "shielded" until then. */
  arenaSafeMs?: number;
  /** Only for players: the last player that hurt it in the arena, and how long ago (ms). */
  rival?: { id: string; msAgo: number };
  /** Only for players in a duel or ranked match (from its countdown on): it cannot leave. */
  fighting?: boolean;
  /** Only for players during the countdown of a match: it stands still and cannot attack. */
  countdown?: boolean;
  /** Only for players in a duel: the coins it put in. They are not in its coins, but are saved with them. */
  stake?: number;
  /** Only for players: its ranked matches in the arena. */
  arena?: ArenaRecord;
  /** Only for NPCs that give more XP than others: this many times as much for the same damage (undefined: 1). */
  xpGiven?: number;
  /** Only for NPCs: the players that damaged it. */
  foughtBy?: Set<string>;
  /**
   * Only for NPCs: the players that damaged it since it last reset, by id: their name, and the factor of the XP and the
   * chance of loot they get from it (decided at their first damage, see Repeat XP in repeatXp.ts).
   */
  xpFighters?: Map<string, { name: string; factor: number }>;
  /** Burning (from a Lava Gollum hit): damage per second and how long it still lasts. */
  burn?: { damagePerSecond: number; msLeft: number };
  /** Poisoned (by Swamp Toads): one entry per stack, each with its damage per second and time left. */
  poison?: { damagePerSecond: number; msLeft: number }[];
  /** Burning from hits of players with the Tome of Fire. */
  embers?: Ember[];
  /** Only for NPCs: how long it is still slower from the Winter Feather (ms). */
  chilledMs?: number;
  /** Only for players: the time since its last attack (ms), for the Ramhead Maul. */
  restMs?: number;
  /** Only for players: the creatures that count for its Hollow Crown, and how long they still do. */
  crown?: { count: number; msLeft: number };
  /** Only for players: how long the Borrowed Shell still protects it (ms). */
  shellMs?: number;
  /** Only for players: saved by the Time Stopper, nothing hurts it for so long (ms). */
  savedMs?: number;
  /** Only for players: the time until its items work again (ms). */
  itemCooldowns?: ItemCooldowns;
  /** Frozen (from a Yeti hit): how long it still cannot move or attack (ms). */
  frozenMs?: number;
  /** Only for players: what it explored of Frelyord (nothing: nothing yet). See World map in docs/DESIGN.md. */
  explored?: Explored;
  /** Only for players: the elemental spells unlocked at their altars (for good). */
  unlockedSpells: Set<Element>;
  /** Only for players: the coins in the coin pouch. */
  coins?: number;
  /** Only for players: the inventory (INVENTORY_SLOTS entries). */
  inventory?: Inventory;
  /** Only for players: what it wears. */
  equipment?: Equipment;
  /** Only for players: teleporting at a Wizard is unlocked (with a teleport scroll). */
  teleportUnlocked?: boolean;
  /** Only for players: the teleport scroll was bought (only once). */
  scrollBought?: boolean;
  /** Only for players: how far it is in its quests. */
  quests?: QuestStates;
  /** Only for players: how far it is in the tutorial tasks (see Tutorial tasks in docs/DESIGN.md). */
  tutorial?: TutorialState;
  /** Only for players: the bounty it has from the Captain. */
  bounty?: Bounty;
  /** Only for players: the kind of NPC of the last bounty that the Captain paid. */
  lastBounty?: string;
  /** Only for players with a bank account: its slots. */
  bank?: Bank;
  /** Only for players: how long until the next health potion can be drunk (ms). */
  potionCooldownMs?: number;
  /** Only for players doing a recall: how long it has lasted (ms), the last movement step that arrived before it, and where in the starter town it goes (undefined: the player spawn). */
  recalling?: { ms: number; fromSeq: number; to?: { x: number; y: number } };
  /** Only for players: unlocking the spell of the altar it touches; walking (in a step after fromSeq), damage or leaving the altar stops it. */
  unlocking?: { element: Element; ms: number; fromSeq: number };
  /** Only for players on the way into or out of a private battle: the screen gets black (`out`, then Game moves it) or normal again (`in`). Until then it stands still and nothing can hurt it. */
  crossing?: { phase: "out" | "in"; ms: number };
  /** Only for players on their way to a solo boss (see Solo bosses in docs/DESIGN.md): which one. */
  soloFight?: SoloChoice;
  /** Only for players with a solo boss: how fast they walk there (water, slow time; undefined: 1). */
  footing?: number;
  /** Only for players: their bones, for the Wrong Skeleton. */
  bones?: BoneBank;
  /** Debug: walks DEBUG_FAST_FACTOR times faster. */
  debugFast?: boolean;
  /** Debug: deals DEBUG_STRONG_FACTOR times more damage. */
  debugStrong?: boolean;
  /** Only for players: what is counted for the rankings (kills, jobs, deaths, coins earned; see Leaderboard in docs/DESIGN.md). */
  counts?: Counts;
  /** Players: what is kept for the progression board. */
  feats?: Feats;
  /** Only for players that hold the mouse button: where they shoot or swing at. */
  aim?: { x: number; y: number };
  /** Only for players: where they pressed the mouse button since the last tick, so that a quick click is a swing or a shot too. */
  clicked?: { x: number; y: number };
  /** Only for players: the time until they can shoot or swing again (ms). */
  msUntilShot?: number;
  /** Only for a developer with its free camera on: it stands still, nothing can hurt it and NPCs leave it alone. */
  watching?: boolean;
}

/** New ball with full health and its own copy of the stats. */
export function createBall(
  id: string,
  name: string,
  x: number,
  y: number,
  element: Element,
  isNpc: boolean,
  stats: Stats,
  radius = BALL_RADIUS,
): Ball {
  return {
    id,
    name,
    x,
    y,
    radius,
    element,
    style: "melee",
    isNpc,
    ...cloneStats(stats),
    ...(isNpc ? {} : { styleXp: emptyStyleXp() }),
    health: stats.maxHealth,
    friendly: false,
    unlockedSpells: new Set(),
    inputSeq: 0,
    vx: 0,
    vy: 0,
    input: { ...NO_INPUT },
    msSinceDamage: REGEN_DELAY_MS,
  };
}

/** A player's XP in every element in every combat style; elementXp follows (its three styles together). */
export function setStyleXp(ball: Ball, xp: StyleXp): void {
  ball.styleXp = cloneStyleXp(xp);
  ball.elementXp = xpPerElement(ball.styleXp);
}

/** A player gets XP in an element, in its active combat style (or in `style`: that of a projectile). NPCs get no XP. */
export function addXp(ball: Ball, element: Element, amount: number, style: CombatStyle = ball.style): void {
  if (ball.isNpc || !ball.styleXp) return;
  ball.styleXp[style][element] += amount;
  ball.elementXp[element] += amount;
}

/** The level of every element: for a player the best of its three combat styles. */
export function levelsOf(ball: Ball): PerElement {
  if (ball.balanced) return perElement(BALANCED_LEVEL);
  return ball.styleXp ? bestElementLevels(ball.styleXp) : elementLevels(ball.elementXp);
}

/** The total level: for a player of all 21 levels; for an NPC simply its level. */
export function totalLevelOf(ball: Ball): number {
  if (ball.balanced) return BALANCED_TOTAL_LEVEL;
  if (ball.level !== undefined) return ball.level;
  return ball.styleXp ? styleTotalLevel(ball.styleXp) : totalLevel(elementLevels(ball.elementXp));
}

/**
 * Sets a player's max health (65 + 5 per total level / 3) and attack (9 + 60% of the active style of the active
 * element + 20% of each of its other two styles). When max health goes up, current health goes up by the same amount; when it
 * goes down, current health is only lowered if it is above the new max.
 * A pet whose element is no longer at PET_LEVEL in all three styles is gone (only the debug key lowers levels).
 * With balanced levels (in the arena) all its levels count as BALANCED_LEVEL.
 * Does nothing for NPCs: their stats are fixed per type.
 */
export function updatePlayerStats(ball: Ball): void {
  if (ball.isNpc) return;
  const xp = (ball.styleXp ??= emptyStyleXp());
  const maxHealth = playerMaxHealth(ball.balanced ? BALANCED_TOTAL_LEVEL : styleTotalLevel(xp));
  if (maxHealth > ball.maxHealth) ball.health += maxHealth - ball.maxHealth;
  else ball.health = Math.min(ball.health, maxHealth);
  ball.maxHealth = maxHealth;
  ball.attack = playerAttack(ball.balanced ? BALANCED_LEVEL : styleAttackLevel(styleLevels(xp), ball.element, ball.style));
  if (ball.pet && !petUnlocked(styleLevels(xp), ball.pet)) delete ball.pet;
}

/** A player gets balanced levels (in the arena), or its own ones back. It keeps the same part of its health. */
export function setBalanced(ball: Ball, on: boolean): void {
  if ((ball.balanced ?? false) === on) return;
  const part = ball.health / ball.maxHealth;
  if (on) ball.balanced = true;
  else delete ball.balanced;
  updatePlayerStats(ball);
  ball.health = part * ball.maxHealth;
}

/** The health of a player as it is with its own levels: what is saved. */
export function ownHealth(ball: Ball): number {
  if (!ball.balanced) return ball.health;
  return (ball.health / ball.maxHealth) * playerMaxHealth(styleTotalLevel(ball.styleXp ?? emptyStyleXp()));
}
