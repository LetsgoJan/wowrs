import { BALL_RADIUS, COMBAT_CONTACT_TOLERANCE, elementDamageMultiplier } from "@wowrs/shared";
import type { Ball } from "./ball";

/** Do these two balls touch (and so fight)? */
export function touching(a: Ball, b: Ball): boolean {
  return Math.hypot(a.x - b.x, a.y - b.y) <= 2 * BALL_RADIUS + COMBAT_CONTACT_TOLERANCE;
}

/**
 * One tick of combat. Every player and NPC that touch are fighting. Both take damage
 * at the speed of the other's attack; someone with several opponents splits their
 * attack equally. The attacker's element can add a damage bonus against the target's
 * element.
 *
 * Sets `inCombat` and gives players XP, but does not apply the damage: it returns the
 * total damage per ball id, so the caller can apply all of it at the same time.
 */
export function fight(balls: readonly Ball[], dtMs: number): Map<string, number> {
  const opponents = new Map<string, Ball[]>();
  const addOpponent = (a: Ball, b: Ball) => {
    const list = opponents.get(a.id);
    if (list) list.push(b);
    else opponents.set(a.id, [b]);
  };
  const npcs = balls.filter((b) => b.isNpc);
  for (const p of balls) {
    if (p.isNpc) continue;
    for (const npc of npcs) {
      if (touching(p, npc)) {
        addOpponent(p, npc);
        addOpponent(npc, p);
      }
    }
  }

  const hits: { attacker: Ball; target: Ball; amount: number }[] = [];
  const damageTaken = new Map<string, number>();
  for (const p of balls) {
    const list = opponents.get(p.id) ?? [];
    p.inCombat = list.length > 0;
    const perOpponent = (p.attack / list.length) * (dtMs / 1000);
    for (const target of list) {
      const amount = perOpponent * elementDamageMultiplier(p.element, target.element);
      hits.push({ attacker: p, target, amount });
      damageTaken.set(target.id, (damageTaken.get(target.id) ?? 0) + amount);
    }
  }

  // XP (players only): 1 per point of damage actually dealt, to the active element.
  // If more damage comes in than the target has health left, every attacker gets
  // a proportional share of the health that was really taken.
  for (const { attacker, target, amount } of hits) {
    if (attacker.isNpc) continue;
    const incoming = damageTaken.get(target.id)!;
    const dealt = amount * Math.min(1, target.health / incoming);
    attacker.elementXp[attacker.element] += dealt;
  }

  return damageTaken;
}
