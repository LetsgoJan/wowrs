import { REGEN_DELAY_MS, regenPerSecond } from "@wowrs/shared";
import type { Ball } from "./ball";

/**
 * Advances the time since the last damage and heals once REGEN_DELAY_MS has passed.
 * With `canHeal` false (a walking player) the time still advances, but nothing is healed.
 *
 * NPCs with constant regeneration (Bog Trolls) also heal during the rest of the tick (while
 * the delay has not passed, so also while fighting), at their constant percentage per second.
 */
export function regenerate(ball: Ball, dtMs: number, canHeal = true): void {
  const before = ball.msSinceDamage;
  ball.msSinceDamage += dtMs;
  if (!canHeal || ball.health >= ball.maxHealth) return;
  // Only the part of this tick after the delay counts for normal regeneration.
  const regenMs = Math.max(0, Math.min(dtMs, ball.msSinceDamage - Math.max(before, REGEN_DELAY_MS)));
  const constantPercent = ball.brain?.constantRegenPercent ?? 0;
  const amount =
    (regenPerSecond(ball) * regenMs) / 1000 + (((ball.maxHealth * constantPercent) / 100) * (dtMs - regenMs)) / 1000;
  ball.health = Math.min(ball.maxHealth, ball.health + amount);
}
