import type { CrewPoint, RockLayer } from "./scene";

/** Rules of the crew jobs that the client needs too, to show them (see Crew jobs in docs/DESIGN.md). */

/** Tusker: the boar is in reach of a player from this distance; a shout is worth the most from here, and nothing from the other. */
export const SHOUT_CLOSE = 60;
export const SHOUT_FAR = 320;

/** Two Waves: how fast a fuse burns and a wave grows (units per second). */
export const FUSE_SPEED = 300;
export const WAVE_SPEED = 260;
export const HOLE_RADIUS = 14;

/** How slow the rock is at this place (1: as usual). The last layer that it lies in counts. */
export function slownessAt(layers: readonly RockLayer[], x: number, y: number): number {
  let slow = 1;
  for (const l of layers) if (x * Math.cos(l.a) + y * Math.sin(l.a) >= l.from) slow = l.slow;
  return slow;
}

/** How long a wave takes from one place to another (seconds), in a straight line through the rock. */
export function waveTime(layers: readonly RockLayer[], from: CrewPoint, to: CrewPoint): number {
  const far = Math.hypot(to.x - from.x, to.y - from.y);
  if (layers.length === 0) return far / WAVE_SPEED;
  const steps = Math.max(4, Math.ceil(far / 20));
  let slow = 0;
  for (let i = 0; i < steps; i++) {
    const k = (i + 0.5) / steps;
    slow += slownessAt(layers, from.x + (to.x - from.x) * k, from.y + (to.y - from.y) * k);
  }
  return ((far / WAVE_SPEED) * slow) / steps;
}

/** Two Hammers: a blow this close to the beat hits (ms), and this close is perfect. */
export const HAMMER_HIT_MS = 105;
export const HAMMER_PERFECT_MS = 45;
export const HAMMER_LANES = 4;

/** The Whip: from this speed the blade cuts (units per second), when it goes along the line. */
export const CUT_SPEED = 350;
export const CUT_PIECES = 12;

/** Lantern Keepers: a lantern below this height and this close can be hit; holding longer than this makes no difference (ms). */
export const LANTERN_REACH_UP = 62;
export const LANTERN_REACH = 46;
export const FULL_HOLD_MS = 700;
export const LANTERN_GRAVITY = 42;
export const LANTERN_SPEED = 115;
/** How fast a lantern goes up after holding this long. */
export const lanternLift = (heldMs: number) => 62 + 78 * Math.min(1, heldMs / FULL_HOLD_MS);

/** The Backburn: how far a fan blows, and how wide (radians to both sides). */
export const FAN_REACH = 95;
export const FAN_HALF = 0.6;
