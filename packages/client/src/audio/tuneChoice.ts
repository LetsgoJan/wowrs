import { ELDERGROVE_ANCIENT, TIDE_WARDEN, inGrove, isCrewJob, isInterior, isSoloBoss, type MapId, type PrivateBattle, type SoloBoss, type ZoneName } from "@prymoris/shared";
import type { TuneId } from "./tunes";

/** Every biome has its own tune, on the map of the town and in Frelyord. */
export const ZONE_TUNES: Partial<Record<ZoneName, TuneId>> = {
  "Driftmoor Coast": "driftmoor",
  Eldergrove: "eldergrove",
  Stonecrown: "stonecrown",
  Frostpeak: "frostpeak",
  "Rocky Shore": "rockyShore",
  "Delta Marsh": "deltaMarsh",
  "The Great Plain": "greatPlain",
  "Fire Lands": "fireLands",
  "Lava Lands": "lavaLands",
  "The Shattered Isles": "shatteredIsles",
  Mistmire: "mistmire",
  "The Thornwood": "thornwood",
  "The Cinderfields": "cinderfields",
  "The Ashen Peaks": "ashenPeaks",
  "Giant's Reach": "giantsReach",
  "The Rimefrost": "rimefrost",
};

/** The private battle with the sea (see Forty Paces in docs/DESIGN.md): the sea monsters, or the Tide Warden himself; that with the Wizard of the starting zone; a solo boss; or the fight with the Eldergrove Ancient. */
export type Battle = SoloBoss | "sea" | "warden" | "trial" | "ancient";
const BATTLE_TUNES: Record<Battle, TuneId> = { hermit: "seaAttack", wire: "tideWarden", bones: "ancient", hour: "ancient", sea: "seaAttack", warden: "tideWarden", trial: "tideWarden", ancient: "ancient" };

/** Where the player is. */
export interface Place {
  mapId: MapId;
  zone: ZoneName | null;
  battle?: Battle | null;
}

/** The tune of a place: in a battle that of the battle, otherwise that of its zone, and outside the zones that of the map (inside a house that of the town). The title screen (null) has that of the town. */
export function tuneOf(place: Place | null): TuneId {
  if (!place) return "town";
  if (place.battle) return BATTLE_TUNES[place.battle];
  return (place.zone && ZONE_TUNES[place.zone]) || (isInterior(place.mapId) ? "town" : place.mapId);
}

/** A player must be this long in another zone before its tune starts, so walking along a border does not keep changing it. */
export const ZONE_TUNE_AFTER_MS = 4000;

/**
 * Which battle the player is in. In a private battle the Tide Warden keeps his tune until the player leaves, also when he is off
 * the screen or beaten. The fight with the Eldergrove Ancient is for who is in its grove while it is awake.
 */
export class BattlePart {
  private part: Battle | null = null;

  /** `me`: where the player is on the map of the town, or null. */
  update(inPrivate: PrivateBattle | null, balls: readonly { name: string }[], me: { x: number; y: number } | null): void {
    if (!inPrivate) this.part = me && inGrove(me) && balls.some((b) => b.name === ELDERGROVE_ANCIENT) ? "ancient" : null;
    else if (isSoloBoss(inPrivate)) this.part = inPrivate;
    else if (isCrewJob(inPrivate)) this.part = null;
    else if (inPrivate === "trial") this.part = "trial";
    else if (this.part !== "warden") this.part = balls.some((b) => b.name === TIDE_WARDEN) ? "warden" : "sea";
  }

  get current(): Battle | null {
    return this.part;
  }
}

/** Chooses the tune to hear while the player moves around. */
export class TuneChoice {
  private playing: { tune: TuneId; mapId: MapId | null; battle: Battle | null } | null = null;
  private next: { tune: TuneId; since: number } | null = null;

  /** Call this often, with the time (ms) and where the player is (null on the title screen). */
  update(now: number, place: Place | null): TuneId {
    const tune = tuneOf(place);
    const mapId = place?.mapId ?? null;
    const battle = place?.battle ?? null;
    // Right away at the start, on going to another map or between the game and the title screen, and when a battle changes.
    // Only the end of the fight with the Eldergrove Ancient waits, as with a zone: a step out of the grove and back does not change the tune.
    const outOfGrove = this.playing?.battle === "ancient" && !battle;
    if (!this.playing || this.playing.mapId !== mapId || (this.playing.battle !== battle && !outOfGrove)) this.playing = { tune, mapId, battle };
    if (tune === this.playing.tune) this.next = null;
    else if (this.next?.tune !== tune) this.next = { tune, since: now };
    else if (now - this.next.since >= ZONE_TUNE_AFTER_MS) {
      this.playing = { tune, mapId, battle };
      this.next = null;
    }
    return this.playing.tune;
  }
}
