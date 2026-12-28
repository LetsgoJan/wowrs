import { ARENA_MIDDLE } from "./arenas";

/** Midnight in the fight with the Stopped Hour: the hands of the clock split the floor, and on the left of them it is dark. */
export function midnightDark(angle: number, at: { x: number; y: number }): boolean {
  return (at.x - ARENA_MIDDLE.x) * -Math.sin(angle) + (at.y - ARENA_MIDDLE.y) * Math.cos(angle) < 0;
}
