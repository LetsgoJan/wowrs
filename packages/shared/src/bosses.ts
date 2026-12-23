import { ELDERGROVE_ANCIENT } from "./eldergroveBoss";
import { TIDE_WARDEN } from "./fortyPaces";

/**
 * The bosses (see NPCs in docs/DESIGN.md): they always give full XP (no repeat XP), and have their own group on the
 * leaderboard.
 */
export const BOSSES: readonly string[] = ["Dragon", TIDE_WARDEN, ELDERGROVE_ANCIENT];

/** Which boss leaves which talisman, and the chance of it every time that boss is defeated. */
export const TALISMAN_DROPS = {
  waterTalisman: { boss: TIDE_WARDEN, chance: 1 / 80 },
  fireTalisman: { boss: "Dragon", chance: 1 / 200 },
  natureTalisman: { boss: ELDERGROVE_ANCIENT, chance: 1 / 5 },
} as const;

export function isBoss(npcName: string): boolean {
  return BOSSES.includes(npcName);
}
