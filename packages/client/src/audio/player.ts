import { REPEAT_MS, SOUNDS, type SoundId } from "./sounds";
import type { SoundRecipe } from "./synth";

/**
 * Where a sound happens: a place in the world, or nowhere (sounds of the own player that are not
 * in the world, like the inventory). `source` is the ball or thing it belongs to, for REPEAT_MS.
 */
export interface SoundEvent {
  sound: SoundId;
  x?: number;
  y?: number;
  source?: string;
}

/** The part of the world on the screen: its middle (the camera) and size. */
export interface ScreenView {
  x: number;
  y: number;
  width: number;
  height: number;
}

/**
 * How loud (0 to 1) and from where (-1 left to 1 right) a sound is heard, or null when it happens
 * off the screen: full volume in the middle, half at the edge (see Audio in docs/DESIGN.md).
 */
export function placement(event: SoundEvent, view: ScreenView): { gain: number; pan: number } | null {
  if (event.x === undefined || event.y === undefined) return { gain: 1, pan: 0 };
  const fx = (event.x - view.x) / (view.width / 2);
  const fy = (event.y - view.y) / (view.height / 2);
  if (Math.abs(fx) > 1 || Math.abs(fy) > 1) return null;
  const edge = Math.max(Math.abs(fx), Math.abs(fy));
  return { gain: 1 - 0.5 * edge, pan: fx * 0.8 };
}

/** Remembers when sounds last played, so quickly repeating ones play at most once per REPEAT_MS. */
export class RepeatLimit {
  private last = new Map<string, number>();

  allow(event: SoundEvent, timeMs: number): boolean {
    const ms = REPEAT_MS[event.sound];
    if (!ms) return true;
    const key = `${event.sound}:${event.source ?? ""}`;
    const last = this.last.get(key);
    if (last !== undefined && timeMs - last < ms) return false;
    this.last.set(key, timeMs);
    return true;
  }
}

/** Plays sound events: placed on the screen and limited in how fast they repeat. */
export class SoundPlayer {
  private queue: SoundEvent[] = [];
  private limit = new RepeatLimit();

  private synth: { play(recipe: SoundRecipe, gain: number, pan: number): void };

  constructor(synth: { play(recipe: SoundRecipe, gain: number, pan: number): void }) {
    this.synth = synth;
  }

  /** Queues sounds; they play at the next `flush`, when the screen is known. */
  add(...events: SoundEvent[]): void {
    this.queue.push(...events);
  }

  flush(view: ScreenView, timeMs: number): void {
    const events = this.queue;
    this.queue = [];
    for (const event of events) {
      const where = placement(event, view);
      if (!where || !this.limit.allow(event, timeMs)) continue;
      this.synth.play(SOUNDS[event.sound], where.gain, where.pan);
    }
  }
}
