import { blocksWay, type GameMap } from "@prymoris/shared";
import type { Ball } from "./ball";
import { obstaclesNear } from "./obstacles";
import { gaveUp, moveNpc, spares, teleportHome, type NpcBrain } from "./npcBehaviour";

/** What moving NPCs needs of the world. */
interface NpcMovementWorld {
  map: GameMap;
  /** What is round and stands still (see World). */
  obstacles: readonly { x: number; y: number; radius: number }[];
  /** Can this NPC shoot at its target from here? */
  clearShot(npc: Ball, target: Ball): boolean;
  /** An NPC is home again after a fight (see FightCredit). */
  resetFight(npc: Ball): void;
  /** Does the NPC with this id come back when it is gone? */
  respawns(id: string): boolean;
}

/**
 * Moves the NPCs that are not at home, around everything in their way. Returns those that are stuck on their way home:
 * they have to be put back there.
 */
export function moveNpcs(npcs: readonly Ball[], all: readonly Ball[], targets: readonly Ball[], dtMs: number, world: NpcMovementWorld): Ball[] {
  const solid = all.filter(blocksWay);
  const obstacles = [...solid, ...world.obstacles];
  const stuck: Ball[] = [];
  for (const npc of npcs) {
    const brain = npc.brain;
    if (!brain || brain.mode === "home") continue; // most NPCs stand still
    // A friend of the Giant cannot hold him back either: they walk through each other.
    const inTheWay = brain.spares ? [...solid.filter((b) => b.isNpc || !spares(brain, b)), ...world.obstacles] : obstacles;
    const returning = brain.mode === "returning";
    moveNpc(npc, brain, dtMs, targets, obstaclesNear(npc, (brain.speed * dtMs) / 1000, inTheWay), world.map, (target) => world.clearShot(npc, target));
    // Home again after a fight: it reset (an evading NPC already did when it started to evade).
    if (returning && (brain.mode as NpcBrain["mode"]) === "home") world.resetFight(npc); // moveNpc changed the mode
    // An evading NPC that is stuck is put at home; another one is gone and back at home as a new NPC.
    if (gaveUp(brain) && npc.evading) teleportHome(npc, brain);
    else if (gaveUp(brain) && world.respawns(npc.id)) stuck.push(npc);
  }
  return stuck;
}
