import {
  DEFAULT_PLAYER_STATS,
  NO_INPUT,
  NPC_TYPES,
  perElement,
  parseMap,
  type Element,
  type GameMap,
  type MoveInput,
  type NpcType,
} from "@wowrs/shared";
import { createBall, type Ball } from "./ball";
import { createNpcBrain } from "./npcBehaviour";

/** Test helpers for the per-tick rules (movement, combat, regeneration). */

/**
 * An NPC type with fixed test stats (the first, low level ones), so the tests of the rules do not
 * change when the NPCs are rebalanced.
 */
export function testNpcType(name: string, maxHealth: number, attack: number, changes: Partial<NpcType> = {}): NpcType {
  const type = NPC_TYPES.find((t) => t.name === name)!;
  return { ...type, stats: { ...type.stats, maxHealth, attack }, ...changes };
}

/** A Goblin with 50 max health and 5 attack, every element at level 1 (element earth), that fights in melee (the real one shoots). */
export const GOBLIN: NpcType = (() => {
  const { style: _style, ...type } = testNpcType("Goblin", 50, 5);
  return { ...type, stats: { ...type.stats, elementXp: perElement(0) } };
})();

export function testPlayer(id: string, x: number, y: number, element: Element = "earth"): Ball {
  return createBall(id, id, x, y, element, false, DEFAULT_PLAYER_STATS);
}

export function testGoblin(id: string, x: number, y: number, element: Element = GOBLIN.element): Ball {
  return createBall(id, GOBLIN.name, x, y, element, true, GOBLIN.stats);
}

export function withInput(ball: Ball, keys: Partial<MoveInput>): Ball {
  ball.input = { ...NO_INPUT, ...keys };
  return ball;
}

/** Map from rows of legend codes (see MAP_LEGEND), e.g. "g" = ground, "r" = rock, "P" = player spawn. */
export function mapFromRows(rows: string[]): GameMap {
  return parseMap(rows[0].length, rows.length, rows.join(""));
}

/** Open ground of size x size tiles, with the player spawn on the middle tile. */
export function openMap(size = 200): GameMap {
  const middle = Math.floor(size / 2);
  return mapFromRows(
    Array.from({ length: size }, (_, y) => (y === middle ? "g".repeat(middle) + "P" + "g".repeat(size - middle - 1) : "g".repeat(size))),
  );
}

/** A Goblin with an NPC brain: home is where it is created. */
export function testNpc(id: string, x: number, y: number, map: GameMap, speed = GOBLIN.speed): Ball {
  const npc = testGoblin(id, x, y);
  npc.brain = createNpcBrain({ ...GOBLIN, speed }, x, y, map);
  return npc;
}

/** The same NPC type, fighting in melee (for the tests of rules that are about walking up and touching). */
export function melee<T extends { style?: unknown }>(type: T): T {
  const { style: _style, ...rest } = type;
  return rest as T;
}
