import { COMBAT_CONTACT_TOLERANCE, DEBUG_STRONG_FACTOR, TALISMANS, TALISMAN_PERCENT, armourDamageFactor, elementDamageMultiplier, styleDamageMultiplier, wornArmour, type Element } from "@prymoris/shared";
import { type Ball, type WardedHit } from "./ball";
import { overTimeFactor, unstoppable } from "./bossItems";
import { DRAIN_SHOWN_MS, spares } from "./npcBehaviour";

/** Do these two balls touch? */
export function touching(a: Ball, b: Ball): boolean {
  const reach = a.radius + b.radius + COMBAT_CONTACT_TOLERANCE;
  // Most balls are far apart: Math.hypot is slow.
  return Math.abs(a.x - b.x) <= reach && Math.abs(a.y - b.y) <= reach && Math.hypot(a.x - b.x, a.y - b.y) <= reach;
}

/** The bonuses of the element and the combat style of an attack, or what the ward of the target makes of them. */
export function typeMultiplier(hit: WardedHit, target: Ball): number {
  return target.ward?.factor(hit) ?? elementDamageMultiplier(hit.element, target.element) * styleDamageMultiplier(hit.style, target.style);
}

/** A player hurt another player (in the arena). */
export function hurtByRival(target: Ball, attacker: Ball): void {
  target.rival = { id: attacker.id, msAgo: 0 };
}

/** A player damaged an NPC: the NPC counts it as one who fought it, and comes for it when it is not chasing anyone. Returns true when it started to chase the player. */
export function foughtBy(npc: Ball, player: Ball): boolean {
  (npc.foughtBy ??= new Set()).add(player.id);
  const brain = npc.brain;
  if (brain && brain.mode !== "chasing" && !spares(brain, player)) {
    brain.mode = "chasing";
    brain.targetId = player.id;
    return true;
  }
  return false;
}

/** 1, or more for a player with the debug feature for more damage switched on. */
export function debugMultiplier(attacker: Ball): number {
  return attacker.debugStrong && !attacker.fighting ? DEBUG_STRONG_FACTOR : 1;
}

/** 1, or more for a player that wears the talisman of the element it fights with. With balanced levels it does nothing. */
export function talismanMultiplier(attacker: Ball): number {
  const amulet = attacker.equipment?.amulet;
  return amulet && !attacker.balanced && TALISMANS[amulet] === attacker.element ? 1 + TALISMAN_PERCENT / 100 : 1;
}

/** 1, or less for a target that wears elemental armour of the element of the attack. With balanced levels it does nothing. */
export function armourMultiplier(target: Ball, element: Element): number {
  return target.equipment && !target.balanced ? armourDamageFactor(wornArmour(Object.values(target.equipment), element)) : 1;
}

/** Does this attacker have bloodlust, and is the target's health low enough for it? */
export function lustsFor(attacker: Ball, target: Ball): boolean {
  const lust = attacker.brain?.bloodlust;
  return lust !== undefined && target.health < (target.maxHealth * lust.belowHealthPercent) / 100;
}

/** 1, or more when the attacker has bloodlust and the target's health is low enough. */
export function bloodlustMultiplier(attacker: Ball, target: Ball): number {
  return lustsFor(attacker, target) ? 1 + attacker.brain!.bloodlust!.bonusPercent / 100 : 1;
}

/** What a hit of this NPC does to its target besides the damage: burning, freezing, poison; and it heals by what it dealt. */
export function hitEffects(npc: Ball, target: Ball, dealt: number): void {
  const brain = npc.brain;
  if (!brain) return;
  if (brain.burn) target.burn = { damagePerSecond: brain.burn.damagePerSecond, msLeft: brain.burn.durationMs };
  if (brain.freezeMs && !unstoppable(target)) target.frozenMs = brain.freezeMs;
  if (brain.poison && brain.msSincePoison >= brain.poison.intervalMs) {
    addPoisonStack(target, brain.poison);
    brain.msSincePoison = 0;
  }
  if (brain.lifeStealPercent && dealt > 0) {
    npc.health = Math.min(npc.maxHealth, npc.health + (dealt * brain.lifeStealPercent) / 100);
    brain.drain = { from: target.id, msLeft: DRAIN_SHOWN_MS };
  }
  if (dealt > 0) brain.dealt = true;
}

/** Adds a stack of poison; at the maximum it replaces the stack closest to running out. */
export function addPoisonStack(
  target: Ball,
  poison: { damagePerSecond: number; durationMs: number; maxStacks: number },
): void {
  const stacks = (target.poison ??= []);
  const stack = { damagePerSecond: poison.damagePerSecond, msLeft: poison.durationMs };
  if (stacks.length < poison.maxStacks) {
    stacks.push(stack);
    return;
  }
  let oldest = 0;
  for (let i = 1; i < stacks.length; i++) if (stacks[i].msLeft < stacks[oldest].msLeft) oldest = i;
  stacks[oldest] = stack;
}

/**
 * Damage from poison this tick, per ball id, and counts the stacks down. Every stack deals its
 * damage per second for as long as it lasts; it is not stopped by leaving the fight.
 */
export function poisonDamage(balls: readonly Ball[], dtMs: number): Map<string, number> {
  const damage = new Map<string, number>();
  for (const b of balls) {
    if (!b.poison) continue;
    let total = 0;
    for (const s of b.poison) {
      const ms = Math.min(dtMs, s.msLeft);
      total += (s.damagePerSecond * ms) / 1000;
      s.msLeft -= ms;
    }
    b.poison = b.poison.filter((s) => s.msLeft > 0);
    if (b.poison.length === 0) delete b.poison;
    damage.set(b.id, total * overTimeFactor(b));
  }
  return damage;
}

/**
 * Returns the ids of the balls that are frozen this tick (they cannot move or attack), and
 * counts their freezes down. A freeze of 1000 ms set in one tick lasts the next 1000 ms of ticks.
 */
export function thaw(balls: readonly Ball[], dtMs: number): Set<string> {
  const frozen = new Set<string>();
  for (const b of balls) {
    if (b.frozenMs === undefined) continue;
    frozen.add(b.id);
    b.frozenMs -= dtMs;
    if (b.frozenMs <= 0) delete b.frozenMs;
  }
  return frozen;
}

/**
 * Damage from burning this tick, per ball id, and counts the burns down. A burn deals its
 * damage per second for as long as it lasts; it is not stopped by leaving the fight.
 */
export function burnDamage(balls: readonly Ball[], dtMs: number): Map<string, number> {
  const damage = new Map<string, number>();
  for (const b of balls) {
    if (!b.burn) continue;
    const ms = Math.min(dtMs, b.burn.msLeft);
    damage.set(b.id, ((b.burn.damagePerSecond * ms) / 1000) * overTimeFactor(b));
    b.burn.msLeft -= ms;
    if (b.burn.msLeft <= 0) delete b.burn;
  }
  return damage;
}
