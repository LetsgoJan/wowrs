import { zoneAt, type MapId } from "@prymoris/shared";
import { Music } from "./music";
import type { Synth } from "./synth";
import { TuneChoice, type Battle } from "./tuneChoice";

/** Where the player is, or null on the title screen. */
export interface Listener {
  mapId: MapId;
  x: number;
  y: number;
  battle: Battle | null;
}

const UPDATE_MS = 250;

/** The music: it plays from the moment the browser allows sound. */
export class Soundscape {
  private music: Music | null = null;
  private tunes = new TuneChoice();

  constructor(synth: Synth, listener: () => Listener | null) {
    // A timer, not the drawing of frames: the music goes on in a tab in the background.
    setInterval(() => {
      const audio = synth.running();
      if (!audio) return;
      this.music ??= new Music(audio.ctx, audio.outputs.music);
      const at = listener();
      this.music.update(this.tunes.update(performance.now(), at && { mapId: at.mapId, zone: zoneAt(at.mapId, at.x, at.y)?.name ?? null, battle: at.battle }));
    }, UPDATE_MS);
  }
}
