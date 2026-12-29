import { type BallState, type Element, ALTAR_UNLOCK_MS, RECALL_MS, cloneStyleXp } from "@prymoris/shared";
import { levelsOf, totalLevelOf, type Ball } from "./ball";

/** What clients see of the effects between a player and the NPCs around it (see World). */
export type FightEffects = Pick<BallState, "slowed" | "enraged">;

/** A ball as clients see it: without what only the server knows. */
export function ballState(full: Ball, availableSpells: Element[], speedFactor: number, effects: FightEffects = {}): BallState {
  const { input: _input, tickStart: _tickStart, msSinceDamage: _ms, brain: _brain, ward: _ward, lastPhase: _lastPhase, foughtBy: _foughtBy, arenaSafeMs: _safeMs, rival: _rival, fighting: _fighting, countdown: _countdown, stake: _stake, arena: _arena, burn: _burn, embers: _embers, chilledMs: _chilled, restMs: _rest, crown: _crown, shellMs: _shell, savedMs: _saved, itemCooldowns: _cooldowns, poison: _poison, frozenMs: _frozen, unlockedSpells: _unlocked, explored: _explored, debugFast: _fast, debugStrong: _strong, watching: _watching, soloFight: _soloFight, footing: _footing, bones: _bones, crossing: _crossing, steps: _steps, stepBudget: _budget, coins: _coins, inventory: _inventory, equipment: _equipment, teleportUnlocked: _teleport, scrollBought: _scroll, quests: _quests, tutorial: _tutorial, bounty: _bounty, bank: _bank, potionCooldownMs: _potion, counts: _counts, feats: _feats, aim: _aim, clicked: _clicked, msUntilShot: _msUntilShot, recalling, unlocking, ...ball } = full;
  return {
    ...ball,
    availableSpells,
    elementXp: { ...ball.elementXp },
    ...(ball.styleXp ? { styleXp: cloneStyleXp(ball.styleXp) } : {}),
    elementLevels: levelsOf(full),
    totalLevel: totalLevelOf(full),
    frozen: _frozen !== undefined,
    ...(_saved !== undefined ? { shielded: true } : {}),
    ...(_burn || _embers ? { burning: true } : {}),
    ...(_poison ? { poisoned: _poison.length } : {}),
    ...(effects.slowed || _chilled !== undefined ? { slowed: true } : {}),
    ...(effects.enraged ? { enraged: true } : {}),
    ...(_brain?.drain ? { drains: _brain.drain.from } : {}),
    ...(recalling ? { recall: Math.min(1, recalling.ms / RECALL_MS) } : {}),
    ...(unlocking ? { unlocking: { element: unlocking.element, progress: Math.min(1, unlocking.ms / ALTAR_UNLOCK_MS) } } : {}),
    speedFactor,
  };
}
