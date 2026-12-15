import type { MapId, ZoneName } from "@wowrs/shared";
import type { TuneId } from "./tunes";

/** Every zone of the town map has its own tune; the zones of Frelyord have that of Frelyord. */
export const ZONE_TUNES: Partial<Record<ZoneName, TuneId>> = {
  "Driftmoor Coast": "driftmoor",
  Eldergrove: "eldergrove",
  Stonecrown: "stonecrown",
  Frostpeak: "frostpeak",
};

/** The tune of a place: that of its zone, and outside the zones that of the map. The title screen (null) has that of the town. */
export function tuneOf(place: { mapId: MapId; zone: ZoneName | null } | null): TuneId {
  if (!place) return "town";
  return (place.zone && ZONE_TUNES[place.zone]) || place.mapId;
}

/** A player must be this long in another zone before its tune starts, so walking along a border does not keep changing it. */
export const ZONE_TUNE_AFTER_MS = 4000;

/** Chooses the tune to hear while the player moves around. */
export class TuneChoice {
  private playing: { tune: TuneId; mapId: MapId | null } | null = null;
  private next: { tune: TuneId; since: number } | null = null;

  /** Call this often, with the time (ms) and where the player is (null on the title screen). */
  update(now: number, place: { mapId: MapId; zone: ZoneName | null } | null): TuneId {
    const tune = tuneOf(place);
    const mapId = place?.mapId ?? null;
    // Right away at the start, and on going to another map or between the game and the title screen.
    if (!this.playing || this.playing.mapId !== mapId) this.playing = { tune, mapId };
    if (tune === this.playing.tune) this.next = null;
    else if (this.next?.tune !== tune) this.next = { tune, since: now };
    else if (now - this.next.since >= ZONE_TUNE_AFTER_MS) {
      this.playing.tune = tune;
      this.next = null;
    }
    return this.playing.tune;
  }
}
