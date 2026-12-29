import { chillFactor, extraLeash } from "./bossItems";
import {
  PROJECTILES,
  npcStyle,
  shoots,
  type CombatStyle,
  type Element,
  wears,
  type GameMap,
  type ItemType,
  type NpcType,
} from "@prymoris/shared";
import type { Ball } from "./ball";
import { NPC_RACES, blockedForPlayers, moveBy, type Circle, type TerrainBlocker } from "@prymoris/shared";

/** What an NPC is doing. */
export type NpcMode = "home" | "chasing" | "returning";

/** Internal NPC state (not sent to clients). */
export interface NpcBrain {
  speed: number;
  /** Distance within which it starts chasing a player. */
  aggroRange: number;
  /** It returns home when its target is further away than this. */
  leashRange: number;
  /** The player this NPC has aggro on moves this percentage slower (0: no slow). */
  aggroSlowPercent: number;
  /** One heavy hit every this many ms, instead of the usual pace of its style (undefined: the usual pace). */
  hitIntervalMs?: number;
  /** Each hit sets the target burning like this (undefined: no burn). */
  burn?: { damagePerSecond: number; durationMs: number };
  /** More damage against targets with low health (undefined: no bloodlust). */
  bloodlust?: { belowHealthPercent: number; bonusPercent: number };
  /** Heals by this percentage of the damage it actually deals (undefined: no life steal). */
  lifeStealPercent?: number;
  /** It just stole life: the id of the player it took it from, and how long clients still see that (ms). */
  drain?: { from: string; msLeft: number };
  /** Poisons its opponents while fighting (undefined: no poison). */
  poison?: { damagePerSecond: number; durationMs: number; maxStacks: number; intervalMs: number };
  /** Time since the last stack of poison it gave; it keeps counting when not fighting. */
  msSincePoison: number;
  /** Regenerates this percentage per second at all times (undefined: only normal regeneration). */
  constantRegenPercent?: number;
  /** It attacks everybody around it: a swing goes all around, and a projectile goes to each who fights it. */
  fullAttackOnEach?: boolean;
  /** Each hit freezes the target for this many ms (undefined: no freeze). */
  freezeMs?: number;
  /** When it gets aggro by itself or because a player hurt it, the NPCs of its type within this range join in (undefined: no herd). */
  herdRange?: number;
  /** A player carrying this item is its friend: no aggro, no fight (undefined: nobody). */
  spares?: ItemType;
  /** Where the NPC spawned, and returns to. */
  homeX: number;
  homeY: number;
  /** Its projectiles fly this many times as far, and it shoots from this many times as far (undefined: 1). */
  shootingRangeFactor?: number;
  /** It changes to the next of these elements every `everyMs` (undefined: it keeps its element). */
  switchesElement?: { elements: readonly Element[]; everyMs: number };
  /** Time since it last changed element (ms). */
  msSinceElement: number;
  /** It also starts chasing players that stand completely still (the sea monsters of the village attack). */
  chasesStillPlayers?: boolean;
  /** It stays where this is true, and only chases players there (what comes to help the Eldergrove Ancient). */
  within?: (at: { x: number; y: number }) => boolean;
  mode: NpcMode;
  /**
   * Since it last took damage without dealing any and without moving CHEESE_DISTANCE: from where, and how long (ms).
   * Undefined: not being cheesed. See Evading in docs/DESIGN.md.
   */
  cheese?: { x: number; y: number; ms: number };
  /** It took damage this tick. */
  hurt?: boolean;
  /**
   * It dealt damage this tick, or shot at someone with a clear shot: a shot that misses was dodged, which is no cheese
   * (see Evading in docs/DESIGN.md).
   */
  dealt?: boolean;
  /** Gave up on its way home: how long until it tries again (ms). An NPC that respawns is brought home instead (see World). */
  stuckMs?: number;
  /** On its way home: how long it has not come closer to home (ms). */
  stuckForMs?: number;
  /** On its way home: how far it was from home at the last check whether it is stuck, and how long ago that was (ms). */
  progress?: { distance: number; ms: number };
  /** The player being chased. */
  targetId: string | null;
  /** Its combat style: ranged and magic NPCs stand still at their shooting distance and shoot (see shootNpcs in World). */
  style: CombatStyle;
  /** The time until it can shoot or swing again (ms). */
  msUntilShot: number;
}

/** Is this player a friend of the NPC with this brain: does it wear the item that the NPC spares? */
export function spares(brain: Pick<NpcBrain, "spares"> | undefined, player: Ball): boolean {
  return brain?.spares !== undefined && wears(brain.spares, player.equipment);
}

/** An NPC that does not come closer to home for this long (ms) gives up: it is stuck. */
export const STUCK_GIVE_UP_MS = 1000;
/**
 * An NPC that gave up on its way home (and does not respawn) tries again after this long. Trying every tick is a lot of work for
 * the server: after a while there are many of them, and they can stay stuck for good.
 */
export const STUCK_RETRY_MS = 2000;
/** Stuck: in this time (ms) it came less than STUCK_DISTANCE closer to home. Many slide back and forth, so one tick says too little. */
const STUCK_CHECK_MS = 200;
const STUCK_DISTANCE = 1;

/**
 * Evading (see docs/DESIGN.md): an NPC that takes damage while it deals none and moves less than CHEESE_DISTANCE units
 * for CHEESE_MS is being cheesed: it goes home, and cannot be hurt until it is there.
 */
export const CHEESE_MS = 3000;
export const CHEESE_DISTANCE = 30;

/**
 * After the damage of a tick: is this NPC being cheesed (see CHEESE_MS)? Then it evades: it goes home, without a target,
 * and takes no damage until it is there (see moveNpc). Returns whether it started to evade.
 */
export function watchCheese(npc: Ball, brain: NpcBrain, dtMs: number): boolean {
  const { hurt, dealt } = brain;
  brain.hurt = brain.dealt = false;
  if (npc.evading) return false;
  const cheese = brain.cheese;
  if (dealt || (cheese && distance(npc, cheese) >= CHEESE_DISTANCE)) delete brain.cheese;
  else if (cheese) cheese.ms += dtMs;
  if (!brain.cheese) {
    if (hurt && !dealt) brain.cheese = { x: npc.x, y: npc.y, ms: 0 };
    return false;
  }
  if (brain.cheese.ms < CHEESE_MS) return false;
  delete brain.cheese;
  npc.evading = true;
  brain.mode = "returning";
  brain.targetId = null;
  return true;
}

/** An evading NPC is home again: with full health, and it can be fought again. */
function endEvading(npc: Ball): void {
  if (!npc.evading) return;
  delete npc.evading;
  npc.health = npc.maxHealth;
}

/** An evading NPC that is stuck on its way home is put there right away (see Evading in docs/DESIGN.md). */
export function teleportHome(npc: Ball, brain: NpcBrain): void {
  npc.x = brain.homeX;
  npc.y = brain.homeY;
  npc.vx = npc.vy = 0;
  brain.mode = "home";
  brain.stuckMs = undefined;
  brain.stuckForMs = undefined;
  brain.progress = undefined;
  endEvading(npc);
}

/** An NPC that switches between elements (the Dragon) takes the next one when it is time, also when it is not fighting. */
export function switchElement(npc: Ball, brain: NpcBrain, dtMs: number): void {
  if (!brain.switchesElement) return;
  const { elements, everyMs } = brain.switchesElement;
  brain.msSinceElement += dtMs;
  if (brain.msSinceElement < everyMs) return;
  brain.msSinceElement -= everyMs;
  npc.element = elements[(elements.indexOf(npc.element) + 1) % elements.length];
}

/** How long clients see that an NPC stole life. */
export const DRAIN_SHOWN_MS = 600;

/** Counts down how long clients still see that this NPC stole life. */
export function tickDrain(brain: NpcBrain, dtMs: number): void {
  if (brain.drain && (brain.drain.msLeft -= dtMs) <= 0) delete brain.drain;
}

/** Closer than this to home counts as home. */
const HOME_EPSILON = 0.01;

/** Brain of a new NPC of this type at (x, y): that is its home. */
export function createNpcBrain(
  type: Pick<NpcType, "speed" | "aggroRange" | "leashRange" | "aggroSlowPercent" | "hitIntervalMs" | "burn" | "freezeMs" | "poison" | "constantRegenPercent" | "fullAttackOnEach" | "lifeStealPercent" | "bloodlust" | "herdRange" | "race" | "spares" | "style" | "shootingRangeFactor" | "switchesElement">,
  x: number,
  y: number,
): NpcBrain {
  return {
    speed: type.speed,
    aggroRange: type.aggroRange,
    leashRange: type.leashRange,
    aggroSlowPercent: type.aggroSlowPercent ?? 0,
    hitIntervalMs: type.hitIntervalMs,
    burn: type.burn,
    freezeMs: type.freezeMs,
    poison: type.poison,
    constantRegenPercent: type.constantRegenPercent,
    fullAttackOnEach: type.fullAttackOnEach,
    // Ready to poison as soon as it starts fighting.
    msSincePoison: type.poison?.intervalMs ?? 0,
    lifeStealPercent: type.lifeStealPercent,
    bloodlust: type.bloodlust,
    herdRange: type.herdRange,
    spares: type.spares,
    homeX: x,
    homeY: y,
    shootingRangeFactor: type.shootingRangeFactor,
    switchesElement: type.switchesElement,
    msSinceElement: 0,
    chasesStillPlayers: type.race && NPC_RACES[type.race].chasesStillPlayers,
    mode: "home",
    stuckMs: undefined,
    progress: undefined,
    targetId: null,
    style: npcStyle(type),
    msUntilShot: 0,
  };
}

/**
 * Factor for a player's movement speed: every NPC with aggro on the player and a slow
 * multiplies it (e.g. two 25% slows: 0.75 x 0.75 = 0.5625).
 */
export function playerSpeedFactor(playerId: string, npcs: readonly Ball[]): number {
  let factor = 1;
  for (const npc of npcs) {
    const brain = npc.brain;
    if (brain?.mode === "chasing" && brain.targetId === playerId) factor *= 1 - brain.aggroSlowPercent / 100;
  }
  return factor;
}

/** NPCs walk on every terrain a player can walk on, except the gates of the town. */
export const blockedForNpcs: TerrainBlocker = (terrain) => blockedForPlayers(terrain) || terrain === "gate";

function distance(a: { x: number; y: number }, b: { x: number; y: number }): number {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

/** Takes a ball that stepped out of its area back: it slides along the edge when it can, or stays where it was. */
function keepWithin(ball: Ball, from: { x: number; y: number }, within: (at: { x: number; y: number }) => boolean): void {
  if (within(ball)) return;
  const place = [{ x: ball.x, y: from.y }, { x: from.x, y: ball.y }].find(within) ?? from;
  ball.x = place.x;
  ball.y = place.y;
}

/** A player that stands completely still: it makes no NPC start chasing it. */
export function standsStill(player: Ball): boolean {
  return player.vx === 0 && player.vy === 0;
}

/**
 * Chooses what the NPC does this tick:
 * - Chasing, and the target is gone or further than its leash range: return home.
 * - Not chasing (at home or returning): chase the nearest player within its aggro range that is not standing
 *   completely still (against training while away from the keyboard).
 * Returns true when the NPC started chasing a player this way (by itself).
 */
export function updateNpcTarget(npc: Ball, brain: NpcBrain, players: readonly Ball[]): boolean {
  if (npc.evading) return false; // it goes home, whoever is there
  if (brain.mode === "chasing") {
    const target = players.find((p) => p.id === brain.targetId && !spares(brain, p));
    if (target && distance(npc, target) <= brain.leashRange + extraLeash(target) && (brain.within?.(target) ?? true)) return false;
    brain.mode = "returning";
    brain.targetId = null;
  }
  let nearest: Ball | null = null;
  for (const p of players) {
    if (brain.within && !brain.within(p)) continue;
    // Most players are far away: this is much faster than the distance.
    if (Math.abs(p.x - npc.x) > brain.aggroRange || Math.abs(p.y - npc.y) > brain.aggroRange || spares(brain, p) || (standsStill(p) && !brain.chasesStillPlayers)) continue;
    const d = distance(npc, p);
    if (d <= brain.aggroRange && (!nearest || d < distance(npc, nearest))) nearest = p;
  }
  if (!nearest) return false;
  brain.mode = "chasing";
  brain.targetId = nearest.id;
  return true;
}

/**
 * Moves the NPC for `dtMs` in a straight line: towards its target until it touches it,
 * or back home. It is blocked by `obstacles` (all other balls) and by terrain it cannot
 * walk on, and slides along them like every ball. A ranged or magic NPC stops at its shooting
 * distance, but only when `clearShot` says its projectile can hit the target from there; else it comes closer.
 */
export function moveNpc(
  npc: Ball,
  brain: NpcBrain,
  dtMs: number,
  players: readonly Ball[],
  obstacles: readonly Circle[],
  map: GameMap,
  clearShot: (target: Ball) => boolean = () => true,
): void {
  let toX: number;
  let toY: number;
  let stopAt: number; // stop this far from the destination
  if (brain.mode === "chasing") {
    brain.stuckMs = undefined;
    brain.stuckForMs = undefined;
    brain.progress = undefined;
    const target = players.find((p) => p.id === brain.targetId);
    if (!target) return;
    toX = target.x;
    toY = target.y;
    // Touching; ranged and magic NPCs stand still where they can shoot it, when nothing is in the way.
    stopAt = shoots(brain.style) && clearShot(target) ? Math.max(npc.radius + target.radius, PROJECTILES[brain.style].npcDistance * (brain.shootingRangeFactor ?? 1)) : npc.radius + target.radius;
  } else if (brain.mode === "returning") {
    if (brain.stuckMs !== undefined && (brain.stuckMs -= dtMs) > 0) return;
    brain.stuckMs = undefined;
    toX = brain.homeX;
    toY = brain.homeY;
    stopAt = 0;
  } else {
    return;
  }

  const dist = Math.hypot(toX - npc.x, toY - npc.y);
  const step = Math.min((brain.speed * chillFactor(npc) * dtMs) / 1000, Math.max(0, dist - stopAt));
  if (step > 0) {
    const from = { x: npc.x, y: npc.y };
    moveBy(npc, ((toX - npc.x) / dist) * step, ((toY - npc.y) / dist) * step, {
      map,
      obstacles,
      blocks: blockedForNpcs,
    });
    if (brain.within) keepWithin(npc, from, brain.within);
    if (brain.mode === "returning") checkStuck(npc, brain, dist, dtMs);
  }

  if (brain.mode === "returning" && Math.hypot(brain.homeX - npc.x, brain.homeY - npc.y) < HOME_EPSILON) {
    npc.x = brain.homeX;
    npc.y = brain.homeY;
    brain.mode = "home";
    brain.stuckMs = undefined;
    brain.stuckForMs = undefined;
    brain.progress = undefined;
    endEvading(npc);
  }
}

/**
 * After a step on its way home, from `before` away from it: an NPC that hardly comes closer for STUCK_GIVE_UP_MS
 * gives up, and rests for STUCK_RETRY_MS.
 */
function checkStuck(npc: Ball, brain: NpcBrain, before: number, dtMs: number): void {
  const progress = (brain.progress ??= { distance: before, ms: 0 });
  progress.ms += dtMs;
  if (progress.ms < STUCK_CHECK_MS) return;
  const distance = Math.hypot(brain.homeX - npc.x, brain.homeY - npc.y);
  const stuck = distance >= HOME_EPSILON && progress.distance - distance < STUCK_DISTANCE;
  brain.stuckForMs = stuck ? (brain.stuckForMs ?? 0) + progress.ms : undefined;
  if ((brain.stuckForMs ?? 0) >= STUCK_GIVE_UP_MS) {
    brain.stuckMs = STUCK_RETRY_MS;
    brain.stuckForMs = undefined;
  }
  brain.progress = undefined;
}

/** Did this NPC just give up on its way home (see checkStuck)? */
export function gaveUp(brain: NpcBrain): boolean {
  return brain.mode === "returning" && brain.stuckMs === STUCK_RETRY_MS;
}
