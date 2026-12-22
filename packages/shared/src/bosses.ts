import { ELDERGROVE_ANCIENT } from "./eldergroveBoss";
import { TIDE_WARDEN } from "./fortyPaces";

/**
 * The bosses (see NPCs in docs/DESIGN.md): they always give full XP (no repeat XP), and have their own group on the
 * leaderboard.
 */
export const BOSSES: readonly string[] = ["Dragon", TIDE_WARDEN, ELDERGROVE_ANCIENT];

export function isBoss(npcName: string): boolean {
  return BOSSES.includes(npcName);
}
