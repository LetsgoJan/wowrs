import type { GameMap, MapId } from "@wowrs/shared";
import { Ambience, SILENCE, ambientLevels } from "./ambience";
import { Music } from "./music";
import type { Synth } from "./synth";

/** Where the player is, or null on the title screen. */
export interface Listener {
  mapId: MapId;
  map: GameMap;
  x: number;
  y: number;
}

const UPDATE_MS = 250;

/** The music and the ambient sound: they play from the moment the browser allows sound. */
export class Soundscape {
  private playing: { music: Music; ambience: Ambience } | null = null;

  constructor(synth: Synth, listener: () => Listener | null) {
    // A timer, not the drawing of frames: the music goes on in a tab in the background.
    setInterval(() => {
      const audio = synth.running();
      if (!audio) return;
      this.playing ??= { music: new Music(audio.ctx, audio.outputs.music), ambience: new Ambience(audio.ctx, audio.outputs.ambient) };
      const at = listener();
      this.playing.music.update(at?.mapId ?? "town");
      this.playing.ambience.update(at ? ambientLevels(at.map, at.x, at.y) : SILENCE);
    }, UPDATE_MS);
  }
}
