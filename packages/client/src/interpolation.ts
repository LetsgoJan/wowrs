import { TICK_MS, type PlayerState } from "@wowrs/shared";

/**
 * How many ms rendering lags behind the latest received state.
 * Two ticks: that way there is almost always a snapshot before and after the
 * render time, even when an update arrives a bit late.
 */
export const INTERPOLATION_DELAY_MS = 2 * TICK_MS;

const MAX_SNAPSHOTS = 20;

interface Snapshot {
  time: number;
  players: PlayerState[];
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

/**
 * Stores received states and returns the interpolated positions for any
 * moment. Rendering only; the server stays authoritative.
 */
export class SnapshotBuffer {
  private snapshots: Snapshot[] = [];

  push(time: number, players: PlayerState[]): void {
    this.snapshots.push({ time, players });
    // Without rendering (e.g. hidden tab) nothing gets cleaned up: cap it.
    if (this.snapshots.length > MAX_SNAPSHOTS) this.snapshots.shift();
  }

  clear(): void {
    this.snapshots = [];
  }

  /** Players as they were at `time`. Outside the range: nearest snapshot. */
  sample(time: number): PlayerState[] {
    const snaps = this.snapshots;
    if (snaps.length === 0) return [];

    // Drop snapshots we will never need again (keep one before `time`).
    while (snaps.length >= 2 && snaps[1].time <= time) snaps.shift();

    const from = snaps[0];
    const to = snaps[1];
    if (!to || time <= from.time) return from.players;

    const t = Math.min(1, (time - from.time) / (to.time - from.time));
    const previous = new Map(from.players.map((p) => [p.id, p]));

    // Players, names and elements come from the newest snapshot;
    // position and health are interpolated.
    return to.players.map((p) => {
      const old = previous.get(p.id);
      if (!old) return p; // just arrived: place it directly
      return {
        ...p,
        x: lerp(old.x, p.x, t),
        y: lerp(old.y, p.y, t),
        health: lerp(old.health, p.health, t),
      };
    });
  }
}
