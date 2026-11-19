import type { BallState } from "@wowrs/shared";

/** Text above a ball: its name and the level of its active element, e.g. "Goblin (1)". */
export function nameLabel(ball: Pick<BallState, "name" | "element" | "elementLevels">): string {
  return `${ball.name} (${ball.elementLevels[ball.element]})`;
}
