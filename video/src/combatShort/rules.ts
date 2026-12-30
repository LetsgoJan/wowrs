import { elementDamageMultiplier, styleDamageMultiplier } from "@prymoris/shared";
import type { Fighter } from "./timing";

/** The attack of everybody in the arena with balanced levels (see Arena settings in docs/DESIGN.md). */
const ATTACK = 59;

/** The damage of one hit (a second of shooting with a bow), by the rules of the game. */
export function damageOf(attacker: Fighter, target: Fighter): number {
  return ATTACK * elementDamageMultiplier(attacker.element!, target.element!) * styleDamageMultiplier(attacker.style, target.style);
}
