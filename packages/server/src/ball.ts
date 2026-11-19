import {
  REGEN_DELAY_MS,
  NO_INPUT,
  cloneStats,
  type BallState,
  type Element,
  type MoveInput,
  type Stats,
} from "@wowrs/shared";

/** Internal state of a ball; element levels and total level are computed in the snapshot. */
export interface Ball extends Omit<BallState, "elementLevels" | "totalLevel"> {
  input: MoveInput;
  /** Time since the last damage (ms). */
  msSinceDamage: number;
}

/** New ball with full health and its own copy of the stats. */
export function createBall(
  id: string,
  name: string,
  x: number,
  y: number,
  element: Element,
  isNpc: boolean,
  stats: Stats,
): Ball {
  return {
    id,
    name,
    x,
    y,
    element,
    isNpc,
    ...cloneStats(stats),
    health: stats.maxHealth,
    inCombat: false,
    input: { ...NO_INPUT },
    msSinceDamage: REGEN_DELAY_MS,
  };
}
