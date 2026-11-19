import { REGEN_DELAY_MS, regenPerSecond } from "@wowrs/shared";
import type { Ball } from "./ball";

/**
 * Advances the time since the last damage and heals once REGEN_DELAY_MS has passed.
 * With `canHeal` false (a walking player) the time still advances, but nothing is healed.
 */
export function regenerate(ball: Ball, dtMs: number, canHeal = true): void {
  const before = ball.msSinceDamage;
  ball.msSinceDamage += dtMs;
  // Only the part of this tick after the delay counts.
  const regenMs = Math.min(dtMs, ball.msSinceDamage - Math.max(before, REGEN_DELAY_MS));
  if (!canHeal || regenMs <= 0 || ball.health >= ball.maxHealth) return;
  const amount = (regenPerSecond(ball) * regenMs) / 1000;
  ball.health = Math.min(ball.maxHealth, ball.health + amount);
}
