import { DEFAULT_PLAYER_STATS, NO_INPUT, NPC_TYPES, type Element, type MoveInput } from "@wowrs/shared";
import { createBall, type Ball } from "./ball";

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
