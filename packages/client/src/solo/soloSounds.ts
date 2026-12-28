import { MAPS, SOLO_PLACES, type GameMap } from "@prymoris/shared";
import type { SoundEvent } from "../audio/player";
import type { SoundId } from "../audio/sounds";
import type { SceneNow } from "./sceneBuffer";

const TICK_EVERY_MS = 2000;

/** What an attack sounds like when it lands or leaves, by its look; without one it is a thump. */
const LANDS: Record<string, SoundId> = { spout: "splash", powder: "bulletHit", dig: "rockCrumble", strike: "bulletHit", flare: "bulletHit" };
const LEAVES: Record<string, SoundId> = { ball: "bulletHit", shot: "shot", feather: "shot", splinter: "shot", skull: "roar", rock: "scrape" };

/** Somewhere under the glacier something ticks. It stops when somebody comes close. */
export class HiddenTick {
  private last = 0;

  update(map: GameMap, me: { x: number; y: number } | null, now: number): SoundEvent[] {
    if (map !== MAPS.town || !me || now - this.last < TICK_EVERY_MS) return [];
    const { x, y } = SOLO_PLACES.hour;
    const far = Math.hypot(me.x - x, me.y - y);
    if (far > 700 || far < 110) return [];
    this.last = now;
    return [{ sound: "tick", x, y, source: "hour" }];
  }
}

/** The sounds of the fight with a solo boss, from what changed in its scene. */
export class SoloSounds {
  private seen = new Set<number>();
  private bell = 0;

  clear(): void {
    this.seen.clear();
    this.bell = 0;
  }

  update({ scene, landed }: SceneNow, time: number): SoundEvent[] {
    const events: SoundEvent[] = [];
    const once = (id: number, sound: SoundId | null, place: { x: number; y: number }) => {
      if (this.seen.has(id)) return;
      this.seen.add(id);
      if (sound) events.push({ sound, x: place.x, y: place.y });
    };
    for (const mark of landed) if (time >= mark.at) once(mark.id, mark.shape === "lane" ? null : (LANDS[mark.look ?? ""] ?? "thud"), mark);
    // Of a fan of things that fly together only one is heard.
    const together = new Set<string>();
    for (const bolt of scene.bolts) {
      if (time < bolt.from) continue;
      const key = `${bolt.from} ${bolt.look}`;
      once(bolt.id, together.has(key) ? null : (LEAVES[bolt.look] ?? "shot"), bolt);
      together.add(key);
    }
    for (const ring of scene.rings) if (time >= ring.from) once(ring.id, ring.look === "sound" ? "whistle" : "thud", ring);
    for (const wave of scene.hermit?.waves ?? []) once(wave.id, "splash", { x: wave.low, y: 500 });
    const strokes = scene.hour?.bell?.strokes ?? 0;
    if (strokes > this.bell) events.push({ sound: "ding" });
    this.bell = strokes;
    if (this.seen.size > 500) this.seen = new Set([...this.seen].slice(-200));
    return events;
  }
}
