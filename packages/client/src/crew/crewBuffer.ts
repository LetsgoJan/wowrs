import { TICK_MS, type CrewScene } from "@prymoris/shared";

/** A scene of a crew job at one moment, with where it goes next. */
export interface CrewNow<S extends CrewScene = CrewScene> {
  scene: S;
  next: S;
  /** How far it is on the way to the next one (0 to 1). */
  k: number;
}

/** The scenes of a crew job that the server sent (see SceneBuffer): at any time the last one before it counts. */
export class CrewBuffer {
  private scenes: { time: number; scene: CrewScene }[] = [];

  push(time: number, scene: CrewScene): void {
    this.scenes.push({ time, scene });
    if (this.scenes.length > 40) this.scenes.shift();
  }

  clear(): void {
    this.scenes = [];
  }

  at(time: number): CrewNow | null {
    while (this.scenes.length > 1 && this.scenes[1].time <= time) this.scenes.shift();
    const [now, next] = this.scenes;
    if (!now) return null;
    if (!next || next.scene.job !== now.scene.job) return { scene: now.scene, next: now.scene, k: 0 };
    const from = Math.max(now.time, next.time - TICK_MS);
    return { scene: now.scene, next: next.scene, k: Math.max(0, Math.min(1, (time - from) / (next.time - from))) };
  }
}
