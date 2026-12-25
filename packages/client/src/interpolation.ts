import { MOVE_STEP_MS, TICK_MS, type BallState } from "@prymoris/shared";
import { PlaybackClock } from "./playbackClock";

/** Somewhat more than a tick: a state before and after the time shown is there, also when a tick of the server takes long. */
const TICK_DELAY_MS = 1.5 * TICK_MS;

const MAX_SNAPSHOTS = 20;
/** States further apart than this had ticks without a message (nothing changed) between them. */
const GAP_MS = 1.5 * TICK_MS;
/** At most this many places of a player are remembered. */
const MAX_PLACES = 40;

interface Snapshot {
  time: number;
  balls: BallState[];
}

/**
 * Where a player was after which of its steps. The steps of a player are made evenly, but reach the
 * server unevenly: in one tick it moves one step, in the next one five. So a player is not shown by
 * the time of the server but by the time of its steps (`at`: the number of the step x MOVE_STEP_MS).
 */
class PlayerTrack {
  private clock = new PlaybackClock(0);
  private places: { at: number; x: number; y: number }[] = [];

  push(time: number, ball: BallState): void {
    const at = ball.inputSeq * MOVE_STEP_MS;
    const last = this.places.at(-1);
    if (last && at < last.at) {
      // A new ball with the same id (it died and came back): its steps start at 1 again.
      this.places = [];
      this.clock = new PlaybackClock(0);
    } else if (last?.at === at) {
      this.places.pop(); // no step since then: only the latest place counts
    }
    this.clock.receive(at, time);
    this.places.push({ at, x: ball.x, y: ball.y });
    if (this.places.length > MAX_PLACES) this.places.shift();
  }

  /** Where to show the player at `time` (of the server). */
  sample(time: number): { x: number; y: number } {
    const at = this.clock.time(time)!;
    const places = this.places;
    while (places.length >= 2 && places[1].at <= at) places.shift();
    const [from, to] = places;
    if (!to || at <= from.at) return { x: from.x, y: from.y };
    const t = (at - from.at) / (to.at - from.at);
    return { x: lerp(from.x, to.x, t), y: lerp(from.y, to.y, t) };
  }
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

/**
 * Stores received states and returns the interpolated positions for any
 * moment (of the time of the server). Rendering only; the server stays authoritative.
 */
export class SnapshotBuffer {
  private snapshots: Snapshot[] = [];
  private clock = new PlaybackClock(TICK_DELAY_MS);
  private tracks = new Map<string, PlayerTrack>();

  /** The state of the server at `time` arrived, at `arrivedAt` on the clock of the client. */
  push(time: number, balls: BallState[], arrivedAt = time): void {
    this.clock.receive(time, arrivedAt);
    // The server sends nothing while nothing changes: until the tick before this one it all stood as before.
    // Without that, what moves now would glide over the whole quiet time.
    const last = this.snapshots.at(-1);
    if (last && time - last.time > GAP_MS) this.snapshots.push({ time: time - TICK_MS, balls: last.balls });
    this.snapshots.push({ time, balls });
    // Without rendering (e.g. hidden tab) nothing gets cleaned up: cap it.
    if (this.snapshots.length > MAX_SNAPSHOTS) this.snapshots.shift();

    const players = new Map(balls.filter((b) => !b.isNpc).map((b) => [b.id, b]));
    for (const id of this.tracks.keys()) if (!players.has(id)) this.tracks.delete(id);
    for (const [id, ball] of players) {
      let track = this.tracks.get(id);
      if (!track) this.tracks.set(id, (track = new PlayerTrack()));
      track.push(time, ball);
    }
  }

  clear(): void {
    this.snapshots = [];
    this.tracks.clear();
    this.clock = new PlaybackClock(TICK_DELAY_MS);
  }

  /** The time of the server to show at `now` (on the clock of the client): a bit in the past. Null before the first state. */
  timeAt(now: number): number | null {
    return this.clock.time(now);
  }

  /** Balls as they were at `time` (of the server). Outside the range: nearest snapshot. */
  sample(time: number): BallState[] {
    const snaps = this.snapshots;
    if (snaps.length === 0) return [];

    // Drop snapshots we will never need again (keep one before `time`).
    while (snaps.length >= 2 && snaps[1].time <= time) snaps.shift();

    const from = snaps[0];
    const to = snaps[1];
    if (!to || time <= from.time) return from.balls.map((b) => this.placed(b, time));

    const t = Math.min(1, (time - from.time) / (to.time - from.time));
    const previous = new Map(from.balls.map((p) => [p.id, p]));

    // Balls, names and elements come from the newest snapshot;
    // position and health are interpolated.
    return to.balls.map((p) => {
      const old = previous.get(p.id);
      if (!old) return this.placed(p, time); // just arrived: place it directly
      return this.placed({ ...p, x: lerp(old.x, p.x, t), y: lerp(old.y, p.y, t), health: lerp(old.health, p.health, t) }, time);
    });
  }

  /** A player goes to the place of its own steps. */
  private placed(ball: BallState, time: number): BallState {
    const track = this.tracks.get(ball.id);
    return track ? { ...ball, ...track.sample(time) } : ball;
  }
}
