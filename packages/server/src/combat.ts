import { COMBAT_CONTACT_TOLERANCE, DEBUG_STRONG_FACTOR, TALISMANS, TALISMAN_PERCENT, armourDefencePercent, elementDamageMultiplier, shoots, styleDamageMultiplier, type Element } from "@wowrs/shared";
import { addXp, type Ball, type WardedHit } from "./ball";
import { spares, type NpcBrain } from "./npcBehaviour";

/** Do these two balls touch (and so fight)? */
export function touching(a: Ball, b: Ball): boolean {
  const reach = a.radius + b.radius + COMBAT_CONTACT_TOLERANCE;
  // Most balls are far apart: Math.hypot is slow.
  return Math.abs(a.x - b.x) <= reach && Math.abs(a.y - b.y) <= reach && Math.hypot(a.x - b.x, a.y - b.y) <= reach;
}

/**
 * One tick of combat. Every player and NPC that touch are fighting. Both take damage
 * at the speed of the other's attack; someone with several opponents splits their
 * attack equally. The attacker's element can add a damage bonus against the target's
 * element.
 *
 * Some NPCs (Gollums) hit instead: one hit of their full attack (split over their opponents)
 * every hitIntervalMs while fighting, the first one as soon as they start fighting. A hit can
 * also set the target burning (Lava Gollums; see burnDamage) or freeze it (Yetis; see thaw).
 * Balls in `frozen` still fight (they take damage) but deal none.
 *
 * Some NPCs (Sharks) deal more damage to targets with low health (bloodlust), judged by the
 * target's health at the start of the tick.
 *
 * A player that wears a talisman deals more damage with its element.
 *
 * Combat styles: melee deals 30% more to ranged, ranged to magic, magic to melee. Ranged and magic deal no damage by
 * touching (they shoot; see shooting.ts), but whoever touches them still fights them.
 *
 * Some NPCs (Water Spirits) heal by a percentage of the damage they actually deal (life steal).
 *
 * Sets `inCombat`, starts burns, gives players XP and heals life stealers, but does not apply the damage: it returns
 * the total damage per ball id, so the caller can apply all of it at the same time. An attacker deals nothing to a
 * target that `harmless` names (a player in the town to an NPC outside it); the target still fights back. A player
 * gets `xpFactor` times the XP for the damage it deals to an NPC (less from an NPC it fought recently, see repeatXp.ts).
 * Players only fight each other where `rivals` says so (in the arena), and get no XP for it.
 */
export function fight(
  balls: readonly Ball[],
  dtMs: number,
  frozen: ReadonlySet<string> = new Set(),
  harmless: (attacker: Ball, target: Ball) => boolean = () => false,
  xpFactor: (player: Ball, npc: Ball) => number = () => 1,
  rivals: (a: Ball, b: Ball) => boolean = () => false,
): Map<string, number> {
  const opponents = new Map<string, Ball[]>();
  const addOpponent = (a: Ball, b: Ball) => {
    const list = opponents.get(a.id);
    if (list) list.push(b);
    else opponents.set(a.id, [b]);
  };
  const npcs = balls.filter((b) => b.isNpc && !b.friendly); // friendly NPCs (the Wizard) cannot be fought
  for (const p of balls) {
    if (p.isNpc) continue;
    for (const npc of npcs) {
      if (touching(p, npc) && !spares(npc.brain, p) && !npc.spawnedOn?.has(p.id) && !npc.evading) {
        addOpponent(p, npc);
        addOpponent(npc, p);
      }
    }
  }

  const players = balls.filter((b) => !b.isNpc);
  players.forEach((a, i) => {
    for (const b of players.slice(i + 1)) {
      if (!touching(a, b) || !rivals(a, b)) continue;
      addOpponent(a, b);
      addOpponent(b, a);
    }
  });

  const hits: { attacker: Ball; target: Ball; amount: number }[] = [];
  const damageTaken = new Map<string, number>();
  for (const p of balls) {
    const list = opponents.get(p.id) ?? [];
    p.inCombat = list.length > 0;
    // Someone with several opponents splits their attack, except NPCs with many heads (Hydras).
    const share = attackThisTick(p, list.length > 0, dtMs) / (p.brain?.fullAttackOnEach ? 1 : list.length);
    if (p.brain?.poison && !shoots(p.style)) poisonOpponents(p.brain, list, dtMs);
    if (frozen.has(p.id)) continue;
    if (!(share > 0)) continue;
    for (const target of list) {
      if (target.shielded || target.ward?.untouchable || harmless(p, target)) continue; // the Tide Warden behind his shield of water
      const amount =
        share *
        typeMultiplier({ style: p.style, element: p.element, from: p }, target) *
        bloodlustMultiplier(p, target) *
        talismanMultiplier(p) *
        debugMultiplier(p) *
        armourMultiplier(target, p.element);
      if (amount === 0) continue;
      hits.push({ attacker: p, target, amount });
      damageTaken.set(target.id, (damageTaken.get(target.id) ?? 0) + amount);
      const burn = p.brain?.burn;
      if (burn) target.burn = { damagePerSecond: burn.damagePerSecond, msLeft: burn.durationMs };
      const freezeMs = p.brain?.freezeMs;
      if (freezeMs) target.frozenMs = freezeMs;
    }
  }

  // Damage actually dealt: if more damage comes in than the target has health left, every
  // attacker gets a proportional share of the health that was really taken.
  // XP (players only): 1 per point of it, to the active element. Life steal heals by a part of it.
  for (const { attacker, target, amount } of hits) {
    const incoming = damageTaken.get(target.id)!;
    const dealt = amount * Math.min(1, target.health / incoming);
    if (!attacker.isNpc && !target.isNpc) {
      if (dealt > 0) hurtByRival(target, attacker);
    } else if (!attacker.isNpc) {
      addXp(attacker, attacker.element, dealt > 0 ? dealt * xpFactor(attacker, target) : 0);
      if (dealt > 0) foughtBy(target, attacker);
    } else if (dealt > 0 && attacker.brain) attacker.brain.dealt = true;
    const lifeSteal = attacker.brain?.lifeStealPercent;
    if (lifeSteal) attacker.health = Math.min(attacker.maxHealth, attacker.health + (dealt * lifeSteal) / 100);
  }

  return damageTaken;
}

/** The bonuses of the element and the combat style of an attack, or what the ward of the target makes of them. */
export function typeMultiplier(hit: WardedHit, target: Ball): number {
  return target.ward?.factor(hit) ?? elementDamageMultiplier(hit.element, target.element) * styleDamageMultiplier(hit.style, target.style);
}

/** A player hurt another player (in the arena). */
export function hurtByRival(target: Ball, attacker: Ball): void {
  target.rival = { id: attacker.id, msAgo: 0 };
}

/** A player damaged an NPC: the NPC counts it as one who fought it, and comes for it when it is not chasing anyone. */
export function foughtBy(npc: Ball, player: Ball): void {
  (npc.foughtBy ??= new Set()).add(player.id);
  const brain = npc.brain;
  if (brain && brain.mode !== "chasing" && !spares(brain, player)) {
    brain.mode = "chasing";
    brain.targetId = player.id;
  }
}

/** 1, or more for a player with the debug feature for more damage switched on. */
export function debugMultiplier(attacker: Ball): number {
  return attacker.debugStrong ? DEBUG_STRONG_FACTOR : 1;
}

/** 1, or more for a player that wears the talisman of the element it fights with. */
export function talismanMultiplier(attacker: Ball): number {
  const amulet = attacker.equipment?.amulet;
  return amulet && TALISMANS[amulet] === attacker.element ? 1 + TALISMAN_PERCENT / 100 : 1;
}

/** 1, or less for a target that wears elemental armour of the element of the attack. */
export function armourMultiplier(target: Ball, element: Element): number {
  return target.equipment ? 1 - armourDefencePercent(Object.values(target.equipment), element) / 100 : 1;
}

/** 1, or more when the attacker has bloodlust and the target's health is low enough. */
export function bloodlustMultiplier(attacker: Ball, target: Ball): number {
  const lust = attacker.brain?.bloodlust;
  if (!lust || target.health >= (target.maxHealth * lust.belowHealthPercent) / 100) return 1;
  return 1 + lust.bonusPercent / 100;
}

/**
 * The attack a ball deals this tick (before splitting and bonuses): continuous damage, or for
 * hitting NPCs their full attack when a hit lands this tick and otherwise 0. The time since
 * the last hit keeps counting while not fighting.
 */
function attackThisTick(ball: Ball, fighting: boolean, dtMs: number): number {
  if (shoots(ball.style)) return 0; // ranged and magic shoot instead
  const brain = ball.brain;
  if (brain?.hitIntervalMs === undefined) return fighting ? ball.attack * (dtMs / 1000) : 0;
  brain.msSinceHit += dtMs;
  if (!fighting || brain.msSinceHit < brain.hitIntervalMs) return 0;
  brain.msSinceHit = 0;
  return ball.attack;
}

/**
 * Swamp Toads: counts the time since the last stack of poison and, when it is time and the
 * toad is fighting, gives every opponent a new stack.
 */
function poisonOpponents(brain: NpcBrain, opponents: readonly Ball[], dtMs: number): void {
  const poison = brain.poison!;
  brain.msSincePoison += dtMs;
  if (opponents.length === 0 || brain.msSincePoison < poison.intervalMs) return;
  brain.msSincePoison = 0;
  for (const target of opponents) addPoisonStack(target, poison);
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
    damage.set(b.id, total);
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
    damage.set(b.id, (b.burn.damagePerSecond * ms) / 1000);
    b.burn.msLeft -= ms;
    if (b.burn.msLeft <= 0) delete b.burn;
  }
  return damage;
}
