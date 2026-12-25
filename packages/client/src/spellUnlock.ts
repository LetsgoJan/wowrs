import { ALTAR_UNLOCK_MS, type BallState, type Element } from "@prymoris/shared";
import { nearWizard } from "./shopScreen";

/**
 * The animation of an elemental spell unlocked at its altar (see Interface in docs/DESIGN.md): while the player stands
 * still against the altar its padlock trembles and grows, as far as the server says the unlock is; when the spell is
 * unlocked it bursts. When the unlock stops (walking, damage), the lock is back at its normal size.
 */

/** The lock grows as long as an unlock takes; its pieces fly for UNLOCK_BURST_MS. */
export const UNLOCK_GROW_MS = ALTAR_UNLOCK_MS;
export const UNLOCK_BURST_MS = 600;
/** How many times its normal size the lock is when it bursts. */
export const LOCK_MAX_SCALE = 5;

/** The spells the own player unlocked at an altar between two states (not those the Wizard lends). */
export function unlockedAtAltar(before: readonly BallState[] | null, now: readonly BallState[], myId: string | null): Element[] {
  const prev = before?.find((b) => b.id === myId);
  const me = now.find((b) => b.id === myId);
  if (!prev || !me || nearWizard(me, now)) return [];
  return me.availableSpells.filter((e) => !prev.availableSpells.includes(e));
}

/** Where an animation is: the lock growing or its pieces flying, `progress` from 0 to 1. */
export interface UnlockPhase {
  phase: "grow" | "burst";
  progress: number;
}

/** The unlock animations that are playing. */
export class SpellUnlocks {
  /** When the lock of a spell burst. */
  private burst = new Map<Element, number>();
  /** The unlock going on, as the server said it last, and when that came. */
  private growing: { element: Element; progress: number; at: number } | null = null;

  /** The own ball from a new state: how far its unlock is (or that there is none). */
  serverState(me: BallState | undefined, timeMs: number): void {
    this.growing = me?.unlocking ? { ...me.unlocking, at: timeMs } : null;
  }

  /** The spell was unlocked: its lock bursts. */
  start(element: Element, timeMs: number): void {
    this.burst.set(element, timeMs);
    this.growing = null;
  }

  /** Where the animation of this spell is, or null when it has none. */
  phase(element: Element, timeMs: number): UnlockPhase | null {
    const start = this.burst.get(element);
    if (start !== undefined) {
      const ms = Math.max(0, timeMs - start);
      if (ms < UNLOCK_BURST_MS) return { phase: "burst", progress: ms / UNLOCK_BURST_MS };
      this.burst.delete(element);
    }
    if (this.growing?.element !== element) return null;
    // Between two states it grows on smoothly, as the server will say (but never to the end: that is the burst).
    const progress = Math.min(0.99, this.growing.progress + (timeMs - this.growing.at) / UNLOCK_GROW_MS);
    return { phase: "grow", progress };
  }

  clear(): void {
    this.burst.clear();
    this.growing = null;
  }
}

/** How the growing lock is drawn: its size, and how far it trembles (pixels, radians), more and more. */
export function lockPose(progress: number, timeMs: number): { scale: number; dx: number; dy: number; angle: number } {
  const tremble = 1 + 4 * progress;
  return {
    scale: 1 + (LOCK_MAX_SCALE - 1) * progress ** 2,
    dx: Math.sin(timeMs * 0.09) * tremble,
    dy: Math.cos(timeMs * 0.113) * tremble,
    angle: Math.sin(timeMs * 0.07) * (0.08 + 0.17 * progress),
  };
}

const SHARDS = 14;
const SHARD_DISTANCE = 120;

/** The pieces of the burst lock, from its middle: where, how turned and how big (pixels). */
export function lockShards(progress: number): { x: number; y: number; angle: number; size: number }[] {
  const out = 1 - (1 - progress) ** 2; // fast at first
  return Array.from({ length: SHARDS }, (_, i) => {
    // Evenly around, but not all as far and as big.
    const direction = (i / SHARDS) * Math.PI * 2 + (i % 3) * 0.15;
    const distance = 15 + SHARD_DISTANCE * (0.55 + 0.15 * (i % 4)) * out;
    return {
      x: Math.cos(direction) * distance,
      y: Math.sin(direction) * distance + 40 * progress ** 2, // they fall
      angle: direction + progress * (i % 2 ? 7 : -7),
      size: 8 + 3 * (i % 3),
    };
  });
}
