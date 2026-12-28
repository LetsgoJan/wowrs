import { TICK_MS, type BossScene, type Mark } from "@prymoris/shared";

/** How long the ground shows that an attack landed (ms). */
export const LANDED_MS = 350;

interface Timed {
  time: number;
  scene: BossScene;
}

/** A scene as it is at one moment, with where it goes next. */
export interface SceneNow {
  scene: BossScene;
  /** The scene after it, and how far the time shown is on the way there (0 to 1). */
  next: BossScene;
  k: number;
  /** The attacks that just landed. */
  landed: readonly Mark[];
}

/**
 * The scenes of a solo boss that the server sent. The balls are drawn a bit in the past, so the scenes are too: at any time
 * the last one before it counts, and what moves glides on to the next.
 */
export class SceneBuffer {
  private scenes: Timed[] = [];
  private landed: Mark[] = [];

  push(time: number, scene: BossScene): void {
    this.scenes.push({ time, scene });
    if (this.scenes.length > 40) this.advance(this.scenes[1].time);
  }

  clear(): void {
    this.scenes = [];
    this.landed = [];
  }

  /** The scene at `time` (of the server), or null when there is none. */
  at(time: number): SceneNow | null {
    if (this.scenes.length === 0) return null;
    this.advance(time);
    this.landed = this.landed.filter((m) => time - m.at < LANDED_MS && time >= m.at - TICK_MS);
    const [now, next] = this.scenes;
    if (!next) return { scene: now.scene, next: now.scene, k: 0, landed: this.landed };
    // Nothing is sent while nothing changes: the way to the next one is a single tick.
    const from = Math.max(now.time, next.time - TICK_MS);
    return { scene: now.scene, next: next.scene, k: Math.max(0, Math.min(1, (time - from) / (next.time - from))), landed: this.landed };
  }

  private advance(time: number): void {
    while (this.scenes.length > 1 && this.scenes[1].time <= time) {
      const [old, now] = this.scenes;
      const left = new Set(now.scene.marks.map((m) => m.id));
      // Gone when its time had come: it landed. Otherwise it was called off.
      this.landed.push(...old.scene.marks.filter((m) => !left.has(m.id) && m.at <= now.time));
      this.scenes.shift();
    }
  }
}

/** The things of a list with a place, on their way to where they are in the next scene. */
export function gliding<T extends { id: number; x: number; y: number }>(now: readonly T[], next: readonly T[], k: number): T[] {
  const after = new Map(next.map((o) => [o.id, o]));
  return now.map((o) => {
    const to = after.get(o.id);
    return to ? { ...o, x: o.x + (to.x - o.x) * k, y: o.y + (to.y - o.y) * k } : o;
  });
}
