import { HAMMER_LANES, NO_INPUT, type ClientMessage, type MoveInput } from "@prymoris/shared";
import { LANE_KEYS } from "./lava";

/** Two Hammers: every movement key that goes down is a blow in its lane. */
export class LaneKeys {
  private held: MoveInput = { ...NO_INPUT };

  /** The blows of these keys, at the time (of the server) that is on the screen. */
  press(input: MoveInput, at: number): ClientMessage[] {
    const blows = LANE_KEYS.flatMap((key, lane) => (input[key] && !this.held[key] ? [{ type: "crewHit" as const, lane, at }] : []));
    this.held = { ...input };
    return blows;
  }
}

/** On a touch screen: the lane below a finger. The screen is as wide as all lanes together. */
export function laneAt(x: number, width: number): number {
  return Math.max(0, Math.min(HAMMER_LANES - 1, Math.floor((x / width) * HAMMER_LANES)));
}
