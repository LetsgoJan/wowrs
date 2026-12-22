import type { Ball } from "./ball";

/**
 * Herds (Mammoths): when an NPC with a herd range gets aggro on a player by itself (the player
 * came within its aggro range) or because a player hurt it, every NPC of the same type within its herd range (center to
 * center) that is not chasing anyone gets aggro on that player too. NPCs called this way do
 * not call others in turn.
 */
export function callHerd(callers: readonly Ball[], npcs: readonly Ball[]): void {
  for (const caller of callers) {
    const range = caller.brain?.herdRange;
    const targetId = caller.brain?.targetId;
    if (range === undefined || !targetId) continue;
    for (const npc of npcs) {
      const brain = npc.brain;
      if (npc === caller || !brain || npc.name !== caller.name || brain.mode === "chasing") continue;
      if (Math.hypot(npc.x - caller.x, npc.y - caller.y) > range) continue;
      brain.mode = "chasing";
      brain.targetId = targetId;
    }
  }
}
