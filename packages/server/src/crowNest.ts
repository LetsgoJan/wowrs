import { CROW_NEST_CALL_RANGE, CROW_NEST_TRIGGER_RANGE } from "@wowrs/shared";
import type { Ball } from "./ball";

/**
 * Crow nests: when a player is within CROW_NEST_TRIGGER_RANGE of a nest, every NPC that answers
 * nests (crows) within CROW_NEST_CALL_RANGE of that nest gets aggro on that player (the one
 * nearest to the nest if there are several). This happens every tick, so crows that gave up
 * are called again as long as the player stays near the nest. A crow that is already chasing
 * a player keeps chasing that one.
 */
export function callCrows(nests: readonly { x: number; y: number }[], npcs: readonly Ball[], players: readonly Ball[]): void {
  for (const nest of nests) {
    let intruder: Ball | null = null;
    let nearest = Infinity;
    for (const p of players) {
      const d = Math.hypot(p.x - nest.x, p.y - nest.y);
      if (d <= CROW_NEST_TRIGGER_RANGE && d < nearest) {
        intruder = p;
        nearest = d;
      }
    }
    if (!intruder) continue;
    for (const npc of npcs) {
      const brain = npc.brain;
      if (!brain?.answersNest || brain.mode === "chasing") continue;
      if (Math.hypot(npc.x - nest.x, npc.y - nest.y) > CROW_NEST_CALL_RANGE) continue;
      brain.mode = "chasing";
      brain.targetId = intruder.id;
    }
  }
}
