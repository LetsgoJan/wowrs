import {
  DEFAULT_PLAYER_STATS,
  NO_INPUT,
  NPC_TYPES,
  parseMap,
  type Element,
  type GameMap,
  type MoveInput,
} from "@wowrs/shared";
import { createBall, type Ball } from "./ball";
import { createNpcBrain } from "./npcBehaviour";

/** Test helpers for the per-tick rules (movement, combat, regeneration). */

export const GOBLIN = NPC_TYPES.find((t) => t.name === "Goblin")!;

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
